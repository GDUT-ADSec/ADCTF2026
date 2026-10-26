from pydantic import BaseModel


class MCPServiceResponse(BaseModel):
    success: bool
    code: int
    msg: str | None

class ToolExecuteResponse(BaseModel):
    success: bool
    content: str | None
    msg: str | None

class ListToolsResponse(BaseModel):
    success: bool
    tools: list[dict[str, str] | None]
    msg: str