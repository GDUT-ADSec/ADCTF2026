from fastapi import APIRouter

from challenge_mcp_tester.context import storage
from challenge_mcp_tester.models import MCPServiceResponse, ToolExecuteResponse, ListToolsResponse
from challenge_mcp_tester.schema import ExecuteInfo, MCPServiceInfo
from challenge_mcp_tester.utils import execute_tool, render_content, list_tools

api_router = APIRouter()


@api_router.post("/server")
@api_router.patch("/server")
def set_server(service: MCPServiceInfo) -> MCPServiceResponse:
    if not service.address.startswith(("http://", "https://")):
        return MCPServiceResponse(
            success=False,
            code=403,
            msg="MCP server should start with `http://` or `https://` but your server does not match any of them.",
        )
    storage.set("server", service.address)
    storage.set("authorization", service.authorization or None)
    return MCPServiceResponse(success=True, code=200, msg=None)


@api_router.post("/execute")
async def execute(info: ExecuteInfo) -> ToolExecuteResponse:
    if not info.tool:
        return ToolExecuteResponse(
            success=False, content=None, msg="Tool should not be empty."
        )
    server = storage.read("server")
    auth = storage.read("authorization") or None
    if not server:
        return ToolExecuteResponse(
            success=False,
            content=None,
            msg="Server has not set yet. Please set your MCP server first.",
        )
    try:
        resp = await execute_tool(target=server, auth=auth, tool=info.tool, kwargs=info.kwargs)
    except Exception as _:
        return ToolExecuteResponse(
            success=False,
            content=None,
            msg=f"Call tool {info.tool} from MCP failed. Check your MCP server.",
        )
    content = render_content(resp.content)
    return ToolExecuteResponse(success=(not resp.is_error), content=content, msg=None)

@api_router.get("/list")
async def list_tool():
    server = storage.read("server")
    auth = storage.read("authorization") or None
    if not server:
        return ListToolsResponse(
            success=False,
            tools=[],
            msg="Server has not set yet. Please set your MCP server first."
        )
    try:
        tools = await list_tools(server, auth)
    except Exception as _:
        return ListToolsResponse(
            success=False,
            tools=[],
            msg=f"Failed to list tools from {server}. Maybe you can check your MCP server."
        )
    tools = [{str(tool.name): str(tool.description)} for tool in tools]
    return ListToolsResponse(
        success=True,
        tools=tools,
        msg=""
    )