from typing import Any

from pydantic import BaseModel, Field


class MCPServiceInfo(BaseModel):
    address: str
    authorization: str | None


class ExecuteInfo(BaseModel):
    tool: str
    kwargs: dict[str, Any] = Field(default_factory=dict)
