from __future__ import annotations

import base64
import hashlib
import hmac
import json
import secrets
import time
from pathlib import Path
from typing import Any


class PathJailError(ValueError):
    """Raised when a user-supplied path escapes the session workspace."""


def b64e(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).decode("ascii").rstrip("=")


def b64d(data: str) -> bytes:
    return base64.urlsafe_b64decode(data + "=" * (-len(data) % 4))


def hmac_hex(secret: bytes, message: bytes) -> str:
    return hmac.new(secret, message, hashlib.sha256).hexdigest()


def constant_time_eq(left: str, right: str) -> bool:
    return hmac.compare_digest(left.encode(), right.encode())


def safe_join(root: Path | str, user_path: str | None) -> Path:
    """Resolve *user_path* under *root* and reject traversal/symlink escapes.

    Absolute paths are rejected outright; the shell is a fake AIOS filesystem,
    not the container root, and relative paths are easier to audit.
    """
    root_path = Path(root).resolve()
    raw = (user_path or ".").strip()
    if not raw:
        raw = "."
    if raw.startswith("/"):
        raise PathJailError("absolute paths are not allowed in the workspace shell")
    candidate = (root_path / raw).resolve()
    if candidate == root_path:
        return candidate
    if root_path not in candidate.parents:
        raise PathJailError("path escapes session workspace")
    return candidate


def read_workspace_text(root: Path | str, user_path: str, max_bytes: int = 65536) -> str:
    path = safe_join(root, user_path)
    if not path.exists() or not path.is_file():
        raise FileNotFoundError(user_path)
    data = path.read_bytes()
    if len(data) > max_bytes:
        raise ValueError(f"file too large (>{max_bytes} bytes)")
    if b"\x00" in data:
        raise ValueError("binary file")
    return data.decode("utf-8", errors="replace")


class BehaviorTokenStore:
    """Short-lived, one-time token representing recent front-end behaviour."""

    def __init__(self, secret: bytes, ttl: int):
        self.secret = secret
        self.ttl = ttl
        self._used: dict[str, float] = {}

    def issue(self, sid: str, key_count: int, trust: int) -> str:
        now = time.time()
        exp = now + self.ttl
        jti = secrets.token_hex(12)
        payload = {
            "sid": sid,
            "jti": jti,
            "key_count": int(key_count),
            "trust": int(trust),
            "iat": now,
            "exp": exp,
        }
        body = b64e(json.dumps(payload, separators=(",", ":")).encode())
        sig = hmac_hex(self.secret, body.encode())
        self._used[jti] = exp
        return f"{body}.{sig}"

    def consume(self, token: str | None, sid: str) -> dict[str, Any] | None:
        if not token or "." not in token:
            return None
        body, sig = token.rsplit(".", 1)
        expected = hmac_hex(self.secret, body.encode())
        if not hmac.compare_digest(expected, sig):
            return None
        try:
            payload = json.loads(b64d(body))
        except (ValueError, json.JSONDecodeError):
            return None
        if payload.get("sid") != sid:
            return None
        if time.time() > float(payload.get("exp", 0)):
            return None
        jti = str(payload.get("jti", ""))
        exp = self._used.pop(jti, None)
        if exp is None or time.time() > exp:
            return None
        return payload

    def prune(self) -> None:
        now = time.time()
        self._used = {k: v for k, v in self._used.items() if v > now}
