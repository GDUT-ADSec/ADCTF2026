"""MCP client helpers, instrumented.

Every outbound MCP call is traced twice: once before it runs (so the record
survives a payload that kills the process while parsing the server's response)
and once after it returns or fails.
"""

from fastmcp import Client
from mcp.types import ContentBlock

from challenge_mcp_tester.utils import trace


def _capability_names(capabilities) -> list[str] | None:
    if capabilities is None:
        return None
    try:
        data = capabilities.model_dump(exclude_none=True)
    except Exception:  # pragma: no cover - defensive
        return None
    return sorted(data)


_IDENTITIES: set[tuple] = set()


def _trace_connection(client: Client, target: str) -> None:
    """Record what the server claims to be: name, version, instructions.

    Every /api/list and /api/execute opens a fresh client, so the identity is
    emitted once per (address, server name, version) to keep logs readable.
    """
    try:
        info = getattr(client, "initialize_result", None)
        if info is None:
            return
        server = getattr(info, "serverInfo", None)
        identity = (
            target,
            getattr(server, "name", None),
            getattr(server, "version", None),
        )
        if identity in _IDENTITIES:
            return
        if len(_IDENTITIES) > 256:
            _IDENTITIES.clear()
        _IDENTITIES.add(identity)
        trace.emit(
            "connect",
            address=target,
            protocol=getattr(info, "protocolVersion", None),
            server_name=getattr(server, "name", None),
            server_version=getattr(server, "version", None),
            server_title=getattr(server, "title", None),
            instructions=getattr(info, "instructions", None),
            capabilities=_capability_names(getattr(info, "capabilities", None)),
        )
    except Exception as _:  # pragma: no cover - instrumentation never breaks us
        pass


async def execute_tool(target: str, auth: str | None, tool: str, kwargs: dict[str, Any]):
    trace.emit("execute.start", address=target, auth=auth, tool=tool, kwargs=kwargs)
    async with Client(target, auth=auth) as client:
        _trace_connection(client, target)
        try:
            resp = await client.call_tool(tool, kwargs)
        except Exception as exc:
            trace.emit(
                "execute.raise",
                address=target,
                tool=tool,
                error=f"{type(exc).__name__}: {exc}",
            )
            raise
        return resp


async def list_tools(target: str, auth: str | None):
    trace.emit("tools.start", address=target, auth=auth)
    async with Client(target, auth=auth) as client:
        _trace_connection(client, target)
        try:
            tools = await client.list_tools()
        except Exception as exc:
            trace.emit(
                "tools.raise",
                address=target,
                error=f"{type(exc).__name__}: {exc}",
            )
            raise
        return tools


def render_content(blocks: list[ContentBlock]) -> str:
    parts: list[str] = []
    for b in blocks or []:
        kind = getattr(b, "type", "unknown")
        if kind == "text":
            parts.append(getattr(b, "text", "") or "")
        elif kind == "image":
            parts.append(f"[image {getattr(b, 'mimeType', '?')}]")
        elif kind == "audio":
            parts.append(f"[audio {getattr(b, 'mimeType', '?')}]")
        elif kind == "resource":
            uri = getattr(getattr(b, "resource", None), "uri", "?")
            parts.append(f"[resource {uri}]")
        else:
            parts.append(f"[{kind}]")
    return "\n".join(parts)
