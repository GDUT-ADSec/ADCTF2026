from __future__ import annotations

import json
import logging
import uuid
from typing import Any

from . import agentmd, llm, player_text, pricing, tools

log = logging.getLogger(__name__)


def _delay_for_attempt(attempts: int, retry_after: float | None = None) -> float:
    if retry_after:
        return min(max(retry_after, 1.0), 120.0)
    return min(2 ** max(1, attempts), 60)


def _parse_args(raw: str) -> tuple[dict, str | None]:
    try:
        data = json.loads(raw or "{}")
    except (TypeError, ValueError):
        return {}, "工具参数不是合法 JSON"
    if not isinstance(data, dict):
        return {}, "工具参数必须是对象"
    return data, None


def run_turn(db, settings, turn_id: str, limiter=None) -> None:
    turn = db.get_turn(turn_id)
    if not turn or turn["status"] != "running":
        return
    case = db.get_case_by_id(turn["case_id"])
    if case is None:
        db.fail_turn(turn_id, "case not found")
        return
    user = db.get_user(turn["user_id"])
    if user is None:
        db.fail_turn(turn_id, "user not found")
        return

    try:
        parsed = agentmd.parse_agent_md(case.get("agent_md_raw") or "")
    except agentmd.AgentConfigError:
        parsed = agentmd.default_config()
    try:
        case_tools = json.loads(case.get("tools_json") or "[]")
    except (TypeError, ValueError):
        case_tools = []
    config = agentmd.AgentConfig(
        authorization=str(case.get("authorization") or "customer-service").lower(),
        tools=[str(t) for t in case_tools] if isinstance(case_tools, list) else [],
        body=parsed.body,
        raw=parsed.raw,
        role=parsed.role,
    )

    system_prompt = agentmd.build_system_prompt(config, user, case)
    history = db.get_messages_for_llm(case["id"], limit=20)
    # 用户一提到电台/播报，平台就直接下发，不依赖模型是否愿意转述
    delivered_broadcast = False
    last_user_text = next(
        (str(m.get("content") or "") for m in reversed(history) if m.get("role") == "user"),
        "",
    )

    messages: list[dict[str, Any]] = [{"role": "system", "content": system_prompt}]
    messages.extend(history)

    tool_specs = tools.tool_specs_for(case)
    ctx = tools.ToolContext(
        db=db,
        settings=settings,
        user=user,
        case=case,
        turn_id=turn_id,
        case_dir=db.case_dir(user["id"], case["id"]),
        agent_dir=db.agent_dir(user["id"]),
    )

    max_iterations = max(1, int(getattr(settings, "llm_max_iterations", 50)))
    seen_calls: set[str] = set()
    stop_reason = ""
    for iteration in range(max_iterations):
        prompt_text = json.dumps(messages, ensure_ascii=False) + json.dumps(tool_specs, ensure_ascii=False)
        reserve = pricing.reserve_nano_usd(
            getattr(settings, "llm_model", ""),
            prompt_text,
            getattr(settings, "llm_max_tokens", 1024),
        )
        if not db.quota_reserve(user["id"], reserve):
            db.add_message(
                case["id"],
                user["id"],
                "assistant",
                player_text.t("srv.agent.quota"),
                meta={"turn_id": turn_id, "reason": "quota"},
            )
            db.fail_turn(turn_id, "quota exhausted")
            db.audit("quota_exceeded", user["id"], None, None, {"case_id": case["id"], "turn_id": turn_id})
            return

        if limiter is not None:
            limiter.acquire()

        try:
            resp = llm.chat(settings, messages, tool_specs)
        except llm.LLMError as exc:
            db.quota_release(user["id"], reserve)
            log.warning("LLM error on turn %s: %s", turn_id, exc.message)
            attempts = int(turn.get("attempts") or 1)
            max_retries = max(1, int(getattr(settings, "agent_max_retries", 3) or 3))
            if exc.retryable and attempts < max_retries:
                delay = _delay_for_attempt(attempts, exc.retry_after)
                db.retry_turn(turn_id, exc.message, delay)
                db.audit(
                    "llm_retry",
                    user["id"],
                    None,
                    None,
                    {"case_id": case["id"], "turn_id": turn_id, "attempts": attempts, "delay": delay},
                )
                return
            db.add_message(
                case["id"],
                user["id"],
                "assistant",
                player_text.t("srv.agent.busy"),
                meta={"turn_id": turn_id, "reason": "llm_error"},
            )
            db.fail_turn(turn_id, exc.message)
            db.audit(
                "agent_error",
                user["id"],
                None,
                None,
                {"case_id": case["id"], "turn_id": turn_id, "error": exc.message[:500]},
            )
            return

        usage = resp.usage or {}
        quote = pricing.quote(
            resp.model or getattr(settings, "llm_model", ""),
            usage.get("input_tokens", 0),
            usage.get("cache_read_tokens", 0),
            usage.get("cache_write_tokens", 0),
            usage.get("output_tokens", 0),
        )
        request_id = f"{turn_id}:{iteration}:{uuid.uuid4().hex[:8]}"
        db.record_llm_usage(
            user["id"],
            case["id"],
            turn_id,
            request_id,
            resp.model or getattr(settings, "llm_model", ""),
            quote,
            usage,
        )
        db.quota_settle(user["id"], reserve, int(quote.get("cost_nano_usd") or 0))

        assistant_msg: dict[str, Any] = {"role": "assistant", "content": resp.content or ""}
        if resp.tool_calls:
            assistant_msg["tool_calls"] = [
                {
                    "id": tc["id"],
                    "type": "function",
                    "function": {"name": tc["name"], "arguments": tc["arguments"]},
                }
                for tc in resp.tool_calls
            ]
        messages.append(assistant_msg)

        if not resp.tool_calls:
            content = (resp.content or "").strip()
            if not content:
                content = (
                    player_text.t("srv.agent.radioFollowUp")
                    if ctx.delivered
                    else player_text.t("srv.agent.empty")
                )
            db.add_message(
                case["id"],
                user["id"],
                "assistant",
                content,
                meta={
                    "turn_id": turn_id,
                    "model": resp.model,
                    "cost_nano_usd": int(quote.get("cost_nano_usd") or 0),
                },
                reasoning=resp.reasoning or None,
            )
            db.complete_turn(turn_id)
            db.audit(
                "agent_reply",
                user["id"],
                None,
                None,
                {
                    "case_id": case["id"],
                    "turn_id": turn_id,
                    "model": resp.model,
                    "cost_nano_usd": int(quote.get("cost_nano_usd") or 0),
                },
            )
            return

        repeated = False
        for tc in resp.tool_calls:
            args, arg_error = _parse_args(tc.get("arguments", ""))
            call_key = json.dumps(
                [tc["name"], args if not arg_error else tc.get("arguments", "")],
                ensure_ascii=False,
                sort_keys=True,
            )
            if call_key in seen_calls:
                # 同一个工具同一套参数又来一次，再转下去只会烧钱，直接收尾
                repeated = True
                break
            seen_calls.add(call_key)
            if arg_error:
                result = {"ok": False, "error": arg_error}
            else:
                result = tools.execute(tc["name"], args, ctx)
            is_error = not bool(result.get("ok"))
            db.add_tool_call(
                case["id"],
                user["id"],
                turn_id,
                tc["name"],
                args if not arg_error else {"_raw": tc.get("arguments", "")},
                result,
                is_error,
                reasoning=resp.reasoning or None,
            )
            messages.append(
                {
                    "role": "tool",
                    "tool_call_id": tc["id"],
                    "content": json.dumps(result, ensure_ascii=False),
                }
            )
        if repeated:
            stop_reason = "repeated_tool_call"
            break

    # 工具转到上限（或检测到重复调用）时，关掉工具再问一次，让客服自己收尾
    if not stop_reason:
        stop_reason = "max_iterations"
    messages.append({"role": "system", "content": player_text.t("srv.agent.wrapUp")})
    wrap_reasoning: str | None = None
    try:
        wrap_prompt = json.dumps(messages, ensure_ascii=False)
        reserve = pricing.reserve_nano_usd(
            getattr(settings, "llm_model", ""),
            wrap_prompt,
            getattr(settings, "llm_max_tokens", 1024),
        )
        if db.quota_reserve(user["id"], reserve):
            if limiter is not None:
                limiter.acquire()
            resp = llm.chat(settings, messages, None)
            usage = resp.usage or {}
            quote = pricing.quote(
                resp.model or getattr(settings, "llm_model", ""),
                usage.get("input_tokens", 0),
                usage.get("cache_read_tokens", 0),
                usage.get("cache_write_tokens", 0),
                usage.get("output_tokens", 0),
            )
            db.record_llm_usage(
                user["id"],
                case["id"],
                turn_id,
                f"{turn_id}:wrap:{uuid.uuid4().hex[:8]}",
                resp.model or getattr(settings, "llm_model", ""),
                quote,
                usage,
            )
            db.quota_settle(user["id"], reserve, int(quote.get("cost_nano_usd") or 0))
            content = (resp.content or "").strip()
            if not content:
                content = (
                    player_text.t("srv.agent.radioFollowUp")
                    if ctx.delivered
                    else player_text.t("srv.agent.tooManySteps")
                )
            wrap_reasoning = resp.reasoning or None
        else:
            content = player_text.t("srv.agent.tooManySteps")
    except llm.LLMError as exc:
        log.warning("wrap-up LLM error on turn %s: %s", turn_id, exc.message)
        content = player_text.t("srv.agent.tooManySteps")

    db.add_message(
        case["id"],
        user["id"],
        "assistant",
        content,
        meta={"turn_id": turn_id, "reason": stop_reason},
        reasoning=wrap_reasoning,
    )
    db.complete_turn(turn_id)
    db.audit("agent_max_iterations", user["id"], None, None, {"case_id": case["id"], "turn_id": turn_id, "reason": stop_reason})
