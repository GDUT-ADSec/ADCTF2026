from typing import Any

from fastmcp import Client
from mcp.types import ContentBlock


async def execute_tool(target: str, auth: str | None, tool: str, kwargs: dict[str, Any]):
    async with Client(target, auth=auth) as client:
        resp = await client.call_tool(tool, kwargs)
        return resp

async def list_tools(target: str, auth: str | None):
    async with Client(target, auth=auth) as client:
        tools = await client.list_tools()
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