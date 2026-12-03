
from __future__ import annotations

import os
from datetime import datetime, timedelta, timezone

APP_NAME = "天空岛监测终端"

ISSUER = "Luminoria"

TOKEN_TTL = timedelta(hours=12)

LOCAL_TZ = timezone(timedelta(hours=8))


def local_now() -> datetime:
    return datetime.now(LOCAL_TZ)

SECRET_KEY: str = os.urandom(32).hex()

PHANES_PASSWORD: str = os.urandom(32).hex()

RESERVED_UIDS = frozenset()

BLACK_LIST: tuple[str, ...] = (
    "'", '"', "lipsum", ".", "[", "{{",
    "os", "__globals__", "__builtins__", "__import__",
    "self", "first", "filter", "replace", "title",
) + tuple("0123456789")
