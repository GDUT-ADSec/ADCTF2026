from __future__ import annotations

import hashlib
import json
import time

from fastapi import APIRouter

from challenge_mcp_tester.context import storage
from challenge_mcp_tester.models import MCPServiceResponse, ToolExecuteResponse, ListToolsResponse
from challenge_mcp_tester.schema import ExecuteInfo, MCPServiceInfo
from challenge_mcp_tester.utils import execute_tool, render_content, list_tools, trace

api_router = APIRouter()

# Players poll /api/list constantly; only the first full inventory per (address,
# tool set) is logged, later identical polls become one short line.
_TOOL_FINGERPRINTS: dict[str, str] = {}


@api_router.post("/server")
@api_router.patch("/server")
def set_server(service: MCPServiceInfo) -> MCPServiceResponse:
    address = service.address or ""
    auth = service.authorization or None

    if not address.startswith(("http://", "https://")):
        # Also catches the interesting failures: stdio://, file://, raw
        # host:port, or a URL carrying transport parameters in its query.
        trace.emit("server.reject", address=address, auth=auth, reason="scheme")
        return MCPServiceResponse(
            success=False,
            code=403,
            msg="MCP server should start with `http://` or `https://` but your server does not match any of them.",
        )

    previous = storage.read("server")
    storage.set("server", service.address)
    storage.set("authorization", auth)

    trace.emit(
        "server.set",
        address=address,
        auth=auth,
        transport=_transport_kind(address),
        previous=previous or None,
    )
    return MCPServiceResponse(success=True, code=200, msg=None)


@api_router.post("/execute")
async def execute(info: ExecuteInfo) -> ToolExecuteResponse:
    if not info.tool:
        trace.emit("execute.reject", reason="empty-tool")
        return ToolExecuteResponse(
            success=False, content=None, msg="Tool should not be empty."
        )
    server = storage.read("server")
    auth = storage.read("authorization") or None
    if not server:
        trace.emit("execute.reject", reason="no-server", tool=info.tool)
        return ToolExecuteResponse(
            success=False, content=None, msg="Server has not set yet. Please set your MCP server first.",
        )

    started = time.perf_counter()
    try:
        resp = await execute_tool(target=server, auth=auth, tool=info.tool, kwargs=info.kwargs)
    except Exception as _:
        trace.emit(
            "execute.failed",
            address=server,
            tool=info.tool,
            kwargs=info.kwargs,
            ms=_elapsed_ms(started),
        )
        return ToolExecuteResponse(
            success=False, content=None, msg=f"Call tool {info.tool} from MCP failed. Check your MCP server.",
        )
    content = render_content(resp.content)

    trace.emit(
        "execute.done",
        address=server,
        tool=info.tool,
        kwargs=info.kwargs,
        ok=(not resp.is_error),
        is_error=bool(resp.is_error),
        ms=_elapsed_ms(started),
        blocks=len(resp.content or []),
        **trace.content_summary(content),
    )
    return ToolExecuteResponse(success=(not resp.is_error), content=content, msg=None)


@api_router.get("/list")
async def list_tool():
    server = storage.read("server")
    auth = storage.read("authorization") or None
    if not server:
        trace.emit("tools.reject", reason="no-server")
        return ListToolsResponse(
            success=False,
            tools=[],
            msg="Server has not set yet. Please set your MCP server first."
        )

    started = time.perf_counter()
    try:
        tools = await list_tools(server, auth)
    except Exception as _:
        trace.emit("tools.failed", address=server, ms=_elapsed_ms(started))
        return ListToolsResponse(
            success=False,
            tools=[],
            msg=f"Failed to list tools from {server}. Maybe you can check your MCP server."
        )

    summary = trace.tools_summary(tools)
    tools_hash = _fingerprint(summary)
    repeated = _TOOL_FINGERPRINTS.get(server) == tools_hash
    if len(_TOOL_FINGERPRINTS) > 64:
        _TOOL_FINGERPRINTS.clear()
    _TOOL_FINGERPRINTS[server] = tools_hash

    fields = {
        "address": server,
        "ms": _elapsed_ms(started),
        "count": len(tools or []),
        "tools_hash": tools_hash,
        "unchanged": repeated,
    }
    if not repeated:
        # Full inventory only when it changes; repeats stay one short line.
        fields["tools"] = summary
    trace.emit("tools.done", **fields)
    tools = [{str(tool.name): str(tool.description)} for tool in tools]
    return ListToolsResponse(success=True, tools=tools, msg="")


# --------------------------------------------------------------------------- #
# helpers
# --------------------------------------------------------------------------- #
def _elapsed_ms(started: float) -> int:
    return int((time.perf_counter() - started) * 1000)


def _fingerprint(payload) -> str:
    try:
        blob = json.dumps(payload, sort_keys=True, ensure_ascii=False, default=str)
    except Exception:  # pragma: no cover - defensive
        return "unhashable"
    return hashlib.sha1(blob.encode("utf-8", "replace")).hexdigest()[:12]


def _transport_kind(address: str) -> str:
    """Best-effort label: plain HTTP, SSE, or a URL smuggling transport params."""
    lowered = address.lower()
    if "transporttype=" in lowered or "command=" in lowered or "args=" in lowered:
        # e.g. http://127.0.0.1:8080/mcp?transportType=stdio&command=id
        return "http+transport-params"
    if "/sse" in lowered:
        return "sse"
    if lowered.startswith("https://"):
        return "streamable-http(https)"
    return "streamable-http"
