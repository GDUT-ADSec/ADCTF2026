from __future__ import annotations

import json
import logging
import os
import sys
from datetime import datetime

from hack_in_celestia.context import LOCAL_TZ

_CLIP = int(os.environ.get("TRACE_CLIP", "3000"))

_logger = logging.getLogger("celestia.trace")
if not _logger.handlers:
    _handler = logging.StreamHandler(sys.stdout)
    _handler.setFormatter(logging.Formatter("%(message)s"))
    _logger.addHandler(_handler)
    _logger.setLevel(logging.INFO)
    _logger.propagate = False


def clip(text: object, limit: int | None = None) -> str:
    if not isinstance(text, str):
        text = "" if text is None else str(text)
    cap = _CLIP if limit is None else limit
    if len(text) <= cap:
        return text
    return text[:cap] + "…<+" + str(len(text) - cap) + ">"


def client_ip(request) -> str:
    try:
        forwarded = request.headers.get("x-forwarded-for")
        if forwarded:
            return forwarded.split(",")[0].strip()
        if request.client:
            return request.client.host
    except Exception:
        pass
    return "?"


def user_agent(request) -> str:
    try:
        return clip(request.headers.get("user-agent", ""), 120)
    except Exception:
        return ""


def trace(event: str, **fields) -> None:
    record = {"t": datetime.now(LOCAL_TZ).strftime("%Y-%m-%d %H:%M:%S"), "evt": event}
    for key, value in fields.items():
        if value is not None:
            record[key] = value
    try:
        _logger.info("[TRACE] " + json.dumps(record, ensure_ascii=False, default=str))
    except Exception:
        pass
