from __future__ import annotations

from dataclasses import dataclass

import httpx

from . import player_text


class IdentityError(Exception):
    def __init__(self, message: str, status_code: int = 400):
        super().__init__(message)
        self.message = message
        self.status_code = status_code


@dataclass
class Identity:
    platform_id: int
    nickname: str
    email: str
    raw: dict


def verify_code(code: str, server: str, timeout: float = 10.0) -> Identity:
    """Verify a temporary identity code against the platform API.

    This mirrors Challenge-DNSMaster: the code is a hex integer, and the
    platform exposes ``GET /api/account/query?code=<int>`` returning
    ``{"id": ..., "nickname": ..., "email": ...}``.
    """
    code = (code or "").strip()
    if not code:
        raise IdentityError(player_text.t("srv.identity.empty"))
    if len(code) > 128:
        raise IdentityError(player_text.t("srv.identity.badFormat"))
    try:
        code_int = int(code, 16)
    except ValueError as exc:
        raise IdentityError(player_text.t("srv.identity.notHex")) from exc
    if code_int < 0:
        raise IdentityError(player_text.t("srv.identity.badFormat"))
    if not server:
        raise IdentityError(player_text.t("srv.identity.notConfigured"), status_code=503)

    url = server.rstrip("/") + "/api/account/query"
    try:
        resp = httpx.get(
            url,
            params={"code": code_int},
            timeout=timeout,
            follow_redirects=False,
        )
    except httpx.HTTPError as exc:
        raise IdentityError(player_text.t("srv.identity.unavailable"), status_code=503) from exc

    if resp.status_code >= 400:
        raise IdentityError(player_text.t("srv.identity.invalid"), status_code=401)

    try:
        data = resp.json()
    except ValueError as exc:
        raise IdentityError(player_text.t("srv.identity.badData"), status_code=502) from exc
    if not isinstance(data, dict):
        raise IdentityError(player_text.t("srv.identity.badData"), status_code=502)

    try:
        platform_id = int(data.get("id"))
    except (TypeError, ValueError) as exc:
        raise IdentityError(player_text.t("srv.identity.badId"), status_code=502) from exc
    if platform_id <= 0:
        raise IdentityError(player_text.t("srv.identity.badId"), status_code=502)

    nickname = str(data.get("nickname") or "User").strip()[:64] or "User"
    email = str(data.get("email") or "unknown").strip()[:128] or "unknown"
    return Identity(platform_id=platform_id, nickname=nickname, email=email, raw=data)
