
from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

import jwt

from hack_in_celestia import context
from hack_in_celestia.model import User
from hack_in_celestia.utils.verify import verify as _verify

__all__ = ["BLACK_LIST", "issue_token", "decode_token", "forbidden_hit"]

BLACK_LIST: tuple[str, ...] = context.BLACK_LIST

def issue_token(user: User) -> str:
    payload: dict[str, Any] = {
        "sub": user.username.lower(),
        "uid": user.uid,
        "exp": datetime.now(tz=timezone.utc) + context.TOKEN_TTL,
        "iss": context.ISSUER,
    }
    return jwt.encode(payload, context.SECRET_KEY, algorithm="HS256")

def decode_token(token: str) -> dict[str, Any]:
    parts = token.split(".")
    if parts and parts[0]:
        parts[0] += "=" * (-len(parts[0]) % 4)
    return _verify(".".join(parts), context.SECRET_KEY)

def forbidden_hit(template: str) -> str | None:
    for word in BLACK_LIST:
        if word in template:
            return word
    return None
