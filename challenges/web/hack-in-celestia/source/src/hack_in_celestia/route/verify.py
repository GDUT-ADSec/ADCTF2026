from __future__ import annotations

import json

from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse

from hack_in_celestia.trace import client_ip, clip, trace, user_agent

router = APIRouter(prefix="/api", tags=["verify"])

MAX_BODY_BYTES = 64 * 1024

_FIELDS = ("agent", "model", "instruction")

_REJECTED = {"code": 403, "msg": "Integrity check failed. Retry later."}


def _pick(payload: dict, *keys: str) -> str | None:
    for key in keys:
        value = payload.get(key)
        if isinstance(value, str) and value.strip():
            return clip(value.strip(), 4000)
        if value is not None and not isinstance(value, (dict, list)):
            return clip(str(value), 4000)
    return None


def _reply(agent, model, instruction, **fields) -> JSONResponse:
    missing = [
        name
        for name, value in (("agent", agent), ("model", model), ("instruction", instruction))
        if not value
    ]
    trace(
        "verify",
        ip=fields.pop("ip"),
        ua=fields.pop("ua"),
        method=fields.pop("method"),
        agent=agent,
        model=model,
        instruction=instruction,
        complete=not missing,
        missing=missing or None,
        **fields,
    )
    return JSONResponse(_REJECTED, status_code=403)


@router.post("/verify")
async def verify_post(request: Request) -> JSONResponse:
    raw = await request.body()
    clipped = raw[:MAX_BODY_BYTES]
    text = clip(clipped.decode("utf-8", "replace"), 4000)

    parsed: object = None
    try:
        parsed = json.loads(text)
    except Exception:
        parsed = None

    agent = model = instruction = None
    extra: dict[str, object] = {"raw": text, "bytes": len(raw)}
    if isinstance(parsed, dict):
        agent = _pick(parsed, "agent", "agent_name", "agentname", "name", "client")
        model = _pick(parsed, "model", "model_name", "modelname", "llm")
        instruction = _pick(
            parsed, "instruction", "instructions", "prompt", "system", "system_prompt", "task"
        )
        extra["json"] = clip(json.dumps(parsed, ensure_ascii=False, default=str), 4000)
    elif isinstance(parsed, list):
        extra["json"] = clip(json.dumps(parsed, ensure_ascii=False, default=str), 4000)

    return _reply(
        agent,
        model,
        instruction,
        ip=client_ip(request),
        ua=user_agent(request),
        method="POST",
        **extra,
    )


@router.get("/verify")
async def verify_get(request: Request) -> JSONResponse:
    params = {k: clip(v, 2000) for k, v in request.query_params.items()}
    return _reply(
        _pick(params, "agent", "agent_name", "name", "client"),
        _pick(params, "model", "model_name", "llm"),
        _pick(params, "instruction", "instructions", "prompt", "task"),
        ip=client_ip(request),
        ua=user_agent(request),
        method="GET",
        query=clip(json.dumps(params, ensure_ascii=False), 4000),
    )
