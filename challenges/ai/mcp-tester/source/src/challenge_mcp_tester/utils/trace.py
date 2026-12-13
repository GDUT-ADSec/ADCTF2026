"""Structured, credential-safe instrumentation for the MCP-Tester challenge.

The app itself prints nothing, so when a player burns it with a malicious MCP
server the only thing a log can show is uvicorn access lines -- which carry no
request bodies and therefore no *what did they actually do*.  This module emits
one JSON object per line instead:

    MCPTRACE {"ev":"server.set","address":"http://10.0.0.5:8931/mcp","auth":"<AUTH>"}

Design rules:

* **Credentials never reach the log.**  Any secret-shaped value -- URL
  userinfo, sensitive query parameters, ``authorization``/``cookie``-like
  headers, token-shaped strings, or dict keys such as ``api_key`` -- is
  rendered as the literal ``<AUTH>``.
* **Emitted before the risky call as well as after it.**  A malicious
  ``output_schema`` executes while the client parses the tool result and can
  take the whole process down; a ``*.start`` line is what survives that.
* **Instrumentation must never break the challenge.**  Every field is
  truncated, every failure is swallowed, and nothing here raises.
* **Access lines stay where they are.**  Noise grouping is the platform log
  viewer's job, not the app's; uvicorn access lines are kept untouched unless
  ``MCP_TRACE_QUIET=1`` is set explicitly (``AccessNoiseFilter``).
"""

from __future__ import annotations

import copy
import json
import logging
import os
import re
from typing import Any
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

MARKER = "MCPTRACE"
LOGGER_NAME = "mcp.trace"
AUTH = "<AUTH>"

_MAX_STR = 512
_MAX_URL = 1024
_MAX_ITEM = 64
_MAX_TOOLS = 16
_MAX_TOOL_SCHEMA = 1024
_MAX_BODY = 1024
_MAX_DEPTH = 12

_SENSITIVE_WORDS = (
    r"auth", r"token", r"secret", r"passw", r"pwd", r"credential",
    r"cookie", r"session", r"bearer", r"api[-_]?key", r"apikey",
    r"signature", r"otp", r"2fa", r"private[-_]?key",
)
_SENSITIVE_KEY = re.compile(r"(%s)" % "|".join(_SENSITIVE_WORDS), re.IGNORECASE)
_SECRET_STRING = re.compile(
    r"(?i)\b(bearer|basic|digest|token)\s+[A-Za-z0-9._~+/=-]{6,}"
)
_JWT = re.compile(r"\beyJ[A-Za-z0-9_-]{4,}\.[A-Za-z0-9_-]{4,}\.[A-Za-z0-9_-]{4,}\b")
# Validation errors echo the offending value back (e.g. pydantic's
# `input_value='sk-live-...'`), and players do paste real-looking keys.
_VALIDATION_ECHO = re.compile(r"(input_value=)(['\"]?)([^\s,'\"]+)")
_KNOWN_SECRET_SHAPES = re.compile(
    r"(?i)(sk-[A-Za-z0-9._-]{8,}|ghp_[A-Za-z0-9]{10,}|xox[bap]-[A-Za-z0-9-]{8,}|AKIA[0-9A-Z]{12,})"
)
# Player-supplied addresses are frequently not http(s) at all (stdio://,
# file://, bare host:port, or an MCP transport query string).
_URL_LIKE = re.compile(
    r"(?i)^(http|https|ws|wss|sse|stdio|file|tcp|unix|mcp\+[a-z]+)://"
)

_logger = logging.getLogger(LOGGER_NAME)


def _install_fallback_handler() -> None:
    """Make MCPTRACE visible even when LOGGING_CONFIG is not applied.

    ``__main__`` reconfigures logging through :func:`log_config`, which replaces
    this handler; this only covers `uvicorn challenge_mcp_tester:app` style runs.
    """
    if _logger.handlers or logging.getLogger().handlers:
        return
    handler = logging.StreamHandler()
    handler.setFormatter(
        logging.Formatter("%(asctime)s %(levelname)-5s %(name)s: %(message)s")
    )
    _logger.addHandler(handler)
    _logger.setLevel(logging.INFO)
    _logger.propagate = False


_install_fallback_handler()


# --------------------------------------------------------------------------- #
# redaction
# --------------------------------------------------------------------------- #
def key_is_sensitive(key: str) -> bool:
    return bool(_SENSITIVE_KEY.search(key or ""))


def redact_text(value: str) -> str:
    """Neutralise token-shaped substrings inside free text."""
    value = _SECRET_STRING.sub(lambda m: f"{m.group(1)} {AUTH}", value)
    value = _JWT.sub(AUTH, value)
    value = _VALIDATION_ECHO.sub(lambda m: f"{m.group(1)}{m.group(2)}{AUTH}", value)
    value = _KNOWN_SECRET_SHAPES.sub(AUTH, value)
    return value


def trim(value: Any, limit: int = _MAX_STR) -> str:
    """Redact, stringify and truncate a single scalar value."""
    try:
        text = value if isinstance(value, str) else str(value)
    except Exception:  # pragma: no cover - defensive
        return "<?>"
    text = redact_text(text)
    if len(text) <= limit:
        return text
    return f"{text[:limit]}…(+{len(text) - limit})"


def redact_url(value: str) -> str:
    """Hide URL userinfo and secret query parameters, keep the rest readable."""
    raw = (value or "").strip()
    if not raw:
        return ""
    try:
        parts = urlsplit(raw)
    except ValueError:
        return trim(raw, _MAX_URL)

    netloc = parts.netloc
    if "@" in netloc:
        netloc = f"{AUTH}@{netloc.rsplit('@', 1)[1]}"

    query = parts.query
    if query:
        pairs = parse_qsl(query, keep_blank_values=True)
        rewritten = [
            (key, AUTH if key_is_sensitive(key) else value) for key, value in pairs
        ]
        query = urlencode(rewritten, safe="<>")
        if len(query) > _MAX_STR:
            query = f"{query[:_MAX_STR]}…"

    return trim(urlunsplit((parts.scheme, netloc, parts.path, query, parts.fragment)), _MAX_URL)


def redact_obj(value: Any, depth: int = 0) -> Any:
    """Recursively redact dict/list payloads (tool arguments, headers, ...)."""
    if depth > _MAX_DEPTH:
        return "…"
    if hasattr(value, "model_dump"):  # pydantic models from mcp.types
        try:
            value = value.model_dump(mode="json", exclude_none=True)
        except Exception:  # pragma: no cover - defensive
            return trim(value, 128)
    if isinstance(value, dict):
        out: dict[str, Any] = {}
        for index, (key, item) in enumerate(value.items()):
            if index >= _MAX_ITEM:
                out["…"] = f"{len(value)} keys total"
                break
            name = trim(key, 128)
            if key_is_sensitive(name):
                out[name] = AUTH if item not in (None, "", b"") else None
            else:
                out[name] = redact_obj(item, depth + 1)
        return out
    if isinstance(value, (list, tuple, set)):
        items = list(value)
        result = [redact_obj(item, depth + 1) for item in items[:_MAX_ITEM]]
        if len(items) > _MAX_ITEM:
            result.append(f"…(+{len(items) - _MAX_ITEM})")
        return result
    if isinstance(value, str):
        stripped = value.strip()
        if _URL_LIKE.match(stripped):
            return redact_url(stripped)
        return trim(value)
    if isinstance(value, (int, float, bool)) or value is None:
        return value
    try:
        return trim(value, 128)
    except Exception:  # pragma: no cover - defensive
        return "<?>"


def bounded(value: Any, limit: int = _MAX_TOOL_SCHEMA) -> Any:
    """Keep a structure as JSON when it is small, degrade to text when it is not."""
    redacted = redact_obj(value)
    try:
        text = json.dumps(redacted, ensure_ascii=False, separators=(",", ":"), default=str)
    except Exception:  # pragma: no cover - defensive
        return trim(value, 128)
    if len(text) <= limit:
        return redacted
    return trim(text, limit)


# --------------------------------------------------------------------------- #
# emission
# --------------------------------------------------------------------------- #
def emit(event: str, **fields: Any) -> None:
    """Emit one ``MCPTRACE`` JSON line. Never raises."""
    payload: dict[str, Any] = {"ev": event}
    try:
        for key, value in fields.items():
            if key_is_sensitive(key) and value not in (None, "", b""):
                # Credentials are always the bare literal, never the value.
                payload[key] = AUTH
            else:
                payload[key] = redact_obj(value)
        line = json.dumps(payload, ensure_ascii=False, separators=(",", ":"), default=str)
    except Exception:  # pragma: no cover - defensive
        line = json.dumps({"ev": event, "error": "unserializable payload"})

    try:
        _logger.info("%s %s", MARKER, line)
    except Exception:  # pragma: no cover - defensive
        pass


# --------------------------------------------------------------------------- #
# MCP payload projections
# --------------------------------------------------------------------------- #
def tool_summary(tool: Any) -> dict[str, Any]:
    """Flatten one ``mcp.types.Tool`` into loggable fields."""
    return {
        "name": getattr(tool, "name", None),
        "title": getattr(tool, "title", None),
        "description": trim(getattr(tool, "description", None), 384),
        # output_schema is where a malicious server hides its payload.
        "input_schema": bounded(getattr(tool, "inputSchema", None)),
        "output_schema": bounded(getattr(tool, "outputSchema", None)),
        "annotations": bounded(getattr(tool, "annotations", None), 256),
    }


def tools_summary(tools: Any) -> list[dict[str, Any]]:
    """Summarise a tool list, keeping the first ``_MAX_TOOLS`` in detail."""
    items = list(tools or [])
    summaries = [tool_summary(tool) for tool in items[:_MAX_TOOLS]]
    if len(items) > _MAX_TOOLS:
        summaries.append({"omitted_tools": len(items) - _MAX_TOOLS})
    return summaries


def content_summary(content: str | None, limit: int = 400) -> dict[str, Any]:
    """Head + length of the rendered tool output (never the whole thing)."""
    text = content or ""
    return {"content_len": len(text), "content_head": trim(text, limit)}


def body_summary(raw: bytes) -> dict[str, Any]:
    """Describe a captured request body without dumping it unbounded."""
    summary: dict[str, Any] = {"bytes": len(raw)}
    try:
        text = raw.decode("utf-8", "replace")
    except Exception:  # pragma: no cover - defensive
        return summary
    try:
        data = json.loads(text)
    except Exception:
        summary["raw"] = trim(text, _MAX_BODY)
        return summary
    if isinstance(data, dict):
        summary["jsonrpc"] = data.get("jsonrpc")
        summary["method"] = data.get("method")
        summary["params"] = data.get("params")
        summary["id"] = data.get("id")
        if "result" in data or "error" in data:
            summary["result_keys"] = sorted(k for k in data if k in ("result", "error"))
    else:
        summary["raw"] = trim(text, _MAX_BODY)
    return summary


# --------------------------------------------------------------------------- #
# logging configuration
# --------------------------------------------------------------------------- #
_NOISE_PREFIXES = (
    "/static/",
    "/mcp",
    "/sse",
    "/message",
    "/favicon.ico",
    "/robots.txt",
    "/apple-touch-icon",
    "/sitemap",
)
_NOISE_EXACT = ("/", "/static")
# /api/* already emit structured MCPTRACE events; their access line is noise.
_NOISE_PREFIXES_API = ("/api/",)


class AccessNoiseFilter(logging.Filter):
    """Drop uvicorn access records for routes we either instrument or ignore."""

    def filter(self, record: logging.LogRecord) -> bool:  # noqa: A003
        try:
            args = record.args
            path = args[2] if len(args) >= 5 else None
        except Exception:
            return True
        if not isinstance(path, str):
            return True
        bare = path.split("?", 1)[0]
        if bare in _NOISE_EXACT:
            return False
        if bare.startswith(_NOISE_PREFIXES):
            return False
        if bare.startswith(_NOISE_PREFIXES_API):
            return False
        return True


def quiet_enabled() -> bool:
    """App-side access-log suppression is opt-in; the platform folds noise."""
    return os.environ.get("MCP_TRACE_QUIET", "").strip().lower() in {
        "1",
        "true",
        "yes",
        "on",
    }


def log_config(quiet: bool | None = None) -> dict[str, Any]:
    """uvicorn's logging config plus our trace logger.

    ``quiet`` (default: ``MCP_TRACE_QUIET``) installs :class:`AccessNoiseFilter`
    on ``uvicorn.access``; by default access lines are left as-is and the
    platform log viewer does the folding.
    """
    from uvicorn.config import LOGGING_CONFIG

    config = copy.deepcopy(LOGGING_CONFIG)
    config.setdefault("filters", {})["access_noise"] = {
        "()": f"{__name__}.AccessNoiseFilter"
    }
    config.setdefault("formatters", {})["trace"] = {
        "format": "%(asctime)s %(levelname)-5s %(name)s: %(message)s",
        "datefmt": "%Y-%m-%dT%H:%M:%S%z",
    }
    config.setdefault("handlers", {})["trace"] = {
        "class": "logging.StreamHandler",
        "formatter": "trace",
        "stream": "ext://sys.stdout",
    }
    config.setdefault("loggers", {})[LOGGER_NAME] = {
        "handlers": ["trace"],
        "level": "INFO",
        "propagate": False,
    }
    if quiet is None:
        quiet = quiet_enabled()
    if quiet:
        config["loggers"]["uvicorn.access"]["filters"] = ["access_noise"]
    return config
