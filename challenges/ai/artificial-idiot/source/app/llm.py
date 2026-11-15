from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any

import httpx


class LLMError(Exception):
    def __init__(
        self,
        message: str,
        status_code: int | None = None,
        retryable: bool = False,
        retry_after: float | None = None,
    ):
        super().__init__(message)
        self.message = message
        self.status_code = status_code
        self.retryable = retryable
        self.retry_after = retry_after


@dataclass
class LLMResponse:
    content: str = ""
    reasoning: str = ""
    tool_calls: list[dict] = field(default_factory=list)
    usage: dict = field(default_factory=dict)
    model: str = ""
    finish_reason: str = ""
    raw: dict = field(default_factory=dict)


def _endpoint(base: str) -> str:
    base = (base or "").rstrip("/")
    if not base:
        return ""
    if base.endswith("/chat/completions"):
        return base
    if base.endswith("/v1"):
        return base + "/chat/completions"
    return base + "/v1/chat/completions"


def normalize_usage(usage: dict | None) -> dict:
    usage = usage or {}
    try:
        prompt = int(usage.get("prompt_tokens") or 0)
    except (TypeError, ValueError):
        prompt = 0
    try:
        completion = int(usage.get("completion_tokens") or 0)
    except (TypeError, ValueError):
        completion = 0

    cached = 0
    details = usage.get("prompt_tokens_details")
    if isinstance(details, dict):
        try:
            cached = int(details.get("cached_tokens") or 0)
        except (TypeError, ValueError):
            cached = 0
    if not cached:
        for key in ("cache_read_input_tokens", "prompt_cache_hit_tokens", "cached_tokens"):
            try:
                cached = int(usage.get(key) or 0)
            except (TypeError, ValueError):
                cached = 0
            if cached:
                break

    try:
        cache_write = int(usage.get("cache_creation_input_tokens") or usage.get("cache_creation_tokens") or 0)
    except (TypeError, ValueError):
        cache_write = 0

    if "prompt_cache_miss_tokens" in usage:
        try:
            input_tokens = int(usage.get("prompt_cache_miss_tokens") or 0)
        except (TypeError, ValueError):
            input_tokens = 0
    else:
        input_tokens = max(0, prompt - cached - cache_write)

    try:
        total = int(usage.get("total_tokens") or (prompt + completion))
    except (TypeError, ValueError):
        total = prompt + completion

    return {
        "input_tokens": max(0, input_tokens),
        "cache_read_tokens": max(0, cached),
        "cache_write_tokens": max(0, cache_write),
        "output_tokens": max(0, completion),
        "prompt_tokens": max(0, prompt),
        "total_tokens": max(0, total),
        "raw": usage,
    }


def chat(
    settings,
    messages: list[dict],
    tools: list[dict] | None = None,
    max_tokens: int | None = None,
    temperature: float | None = None,
    timeout: float | None = None,
) -> LLMResponse:
    base = _endpoint(getattr(settings, "llm_base_url", ""))
    api_key = getattr(settings, "llm_api_key", "")
    if not base or not api_key:
        raise LLMError("LLM 服务未配置，请联系管理员", retryable=False)

    payload: dict[str, Any] = {
        "model": getattr(settings, "llm_model", "deepseek-v4.1-flash"),
        "messages": messages,
        "temperature": getattr(settings, "llm_temperature", 0.3) if temperature is None else temperature,
        "max_tokens": getattr(settings, "llm_max_tokens", 1024) if max_tokens is None else max_tokens,
        "stream": False,
    }
    if tools:
        payload["tools"] = tools
        payload["tool_choice"] = "auto"

    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
        "Accept": "application/json",
    }

    if timeout is None:
        timeout = float(getattr(settings, "llm_timeout", 180.0) or 180.0)

    try:
        resp = httpx.post(base, headers=headers, json=payload, timeout=timeout)
    except httpx.TimeoutException as exc:
        raise LLMError("LLM 请求超时", retryable=True) from exc
    except httpx.HTTPError as exc:
        raise LLMError(f"LLM 请求失败: {exc}", retryable=True) from exc

    if resp.status_code >= 400:
        retryable = resp.status_code in {408, 409, 425, 429, 500, 502, 503, 504}
        retry_after = None
        raw_retry = resp.headers.get("retry-after")
        if raw_retry:
            try:
                retry_after = float(raw_retry)
            except ValueError:
                retry_after = None
        detail = resp.text[:500] if resp.text else ""
        raise LLMError(
            f"LLM 返回 {resp.status_code}: {detail}",
            status_code=resp.status_code,
            retryable=retryable,
            retry_after=retry_after,
        )

    try:
        data = resp.json()
    except ValueError as exc:
        raise LLMError("LLM 返回了无效 JSON", retryable=True) from exc
    if not isinstance(data, dict):
        raise LLMError("LLM 返回了无效响应", retryable=True)

    choices = data.get("choices") or []
    if not choices or not isinstance(choices[0], dict):
        raise LLMError("LLM 响应缺少 choices", retryable=True)
    choice = choices[0]
    message = choice.get("message") or {}
    content = message.get("content") or ""
    if not isinstance(content, str):
        content = str(content)

    # 推理型模型会把思考过程单独放在 reasoning_content 里，审计要用到
    reasoning = message.get("reasoning_content") or message.get("reasoning") or ""
    if not isinstance(reasoning, str):
        reasoning = str(reasoning)

    tool_calls: list[dict] = []
    for tc in message.get("tool_calls") or []:
        if not isinstance(tc, dict):
            continue
        fn = tc.get("function") or {}
        name = str(fn.get("name") or "").strip()
        if not name:
            continue
        args = fn.get("arguments")
        if not isinstance(args, str):
            import json

            args = json.dumps(args or {}, ensure_ascii=False)
        tool_calls.append(
            {
                "id": str(tc.get("id") or f"call_{len(tool_calls)}"),
                "type": "function",
                "name": name,
                "arguments": args,
            }
        )

    return LLMResponse(
        content=content,
        reasoning=reasoning,
        tool_calls=tool_calls,
        usage=normalize_usage(data.get("usage")),
        model=str(data.get("model") or payload["model"]),
        finish_reason=str(choice.get("finish_reason") or ""),
        raw=data,
    )
