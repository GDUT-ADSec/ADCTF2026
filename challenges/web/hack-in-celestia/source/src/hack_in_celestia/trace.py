from __future__ import annotations

import base64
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


_SKIP_PREFIXES = ("/static/",)
_SKIP_EXACT = frozenset({"/favicon.ico", "/robots.txt", "/api/user/profile"})
_BURST_EVERY = 100
_burst: dict[tuple[str, str, int], list] = {}


def _burst_error(method: str, path: str, status: int, ip: str, ua: str) -> None:
    key = (method, path, status)
    record = _burst.get(key)
    if record is None:
        _burst[key] = [1, ip, ua]
        trace("req_err", method=method, path=path, status=status,
              ip=ip, ua=ua, first=True)
        return
    record[0] += 1
    if record[0] % _BURST_EVERY == 0:
        trace("req_err", method=method, path=path, status=status,
              ip=ip, ua=ua, count=record[0])


def trace_http(*, method: str, path: str, status: int, ms: float,
               ip: str, ua: str, ref: str, query: str) -> None:
    if path.startswith(_SKIP_PREFIXES) or path in _SKIP_EXACT:
        return
    if status >= 400:
        _burst_error(method, path, status, ip, ua)
        return
    trace("req", method=method, path=path, status=status, ms=ms,
          ip=ip, ua=ua, ref=clip(ref, 120) or None, q=clip(query, 320) or None)


def token_summary(raw: str | None) -> dict:
    if not raw:
        return {}
    def decode(segment: str):
        segment = segment + "=" * (-len(segment) % 4)
        try:
            return json.loads(base64.urlsafe_b64decode(segment))
        except Exception:
            return {}
    segments = raw.split(".")
    header = decode(segments[0]) if segments else {}
    claims = decode(segments[1]) if len(segments) > 1 else {}
    summary: dict = {}
    if isinstance(header, dict) and header.get("alg"):
        summary["alg"] = header["alg"]
    if isinstance(claims, dict):
        for key in ("sub", "uid", "exp", "iss"):
            if key in claims:
                summary[key] = claims[key]
    summary["len"] = len(raw)
    return summary
