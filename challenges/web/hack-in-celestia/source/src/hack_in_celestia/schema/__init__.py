
from __future__ import annotations

import re

from pydantic import BaseModel, Field, field_validator

SLUG_RE = re.compile(r"^[a-z0-9][a-z0-9-]{0,47}$")

class LoginRequest(BaseModel):
    username: str = Field(min_length=1, max_length=64)
    password: str = Field(min_length=1, max_length=128)

class PagePayload(BaseModel):

    slug: str = Field(min_length=1, max_length=48)
    title: str = Field(min_length=1, max_length=64)
    body: str = Field(default="", max_length=20000)
    ts: int = Field(ge=0)
    checksum: str = Field(min_length=64, max_length=64)

    @field_validator("slug")
    @classmethod
    def check_slug(cls, value: str) -> str:
        value = value.strip().lower()
        if not SLUG_RE.match(value):
            raise ValueError("路径标识只能包含小写字母、数字与连字符")
        return value

class PageView(BaseModel):
    slug: str
    title: str
    body: str
    author: str
    updated_at: str
