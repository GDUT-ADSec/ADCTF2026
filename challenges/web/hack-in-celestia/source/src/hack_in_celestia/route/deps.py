
from __future__ import annotations

import jwt
from fastapi import Depends, HTTPException, Request
from fastapi.templating import Jinja2Templates

from hack_in_celestia.model import User, UserStore
from hack_in_celestia.utils import decode_token
from hack_in_celestia.trace import client_ip, clip, trace

def get_store(request: Request) -> UserStore:
    return request.app.state.store

def get_templates(request: Request) -> Jinja2Templates:
    return request.app.state.templates

def raw_token(request: Request) -> str | None:
    header = request.headers.get("authorization", "")
    if header.lower().startswith("bearer "):
        return header[7:].strip() or None
    return request.cookies.get("token") or None

def optional_user(request: Request, store: UserStore = Depends(get_store)) -> User | None:
    token = raw_token(request)
    if not token:
        return None
    try:
        claims = decode_token(token)
        uid = claims.get("uid")
        if isinstance(uid, str) and uid.isdigit():
            uid = int(uid)
    except (ValueError, TypeError, jwt.PyJWTError):
        return None

    if not isinstance(uid, int):
        return None
    user = store.by_uid(uid)
    if user is None or str(claims.get("sub", "")).lower() != user.username.lower():
        return None
    return user

def current_user(user: User | None = Depends(optional_user)) -> User:
    if user is None:
        raise HTTPException(status_code=401, detail="尚未接入终端，请先完成身份认证")
    return user

def admin_user(request: Request, user: User | None = Depends(optional_user)) -> User:
    if user is None or not user.is_admin:
        trace("admin_denied", ip=client_ip(request),
              path=clip(str(request.url.path), 80),
              token=clip(raw_token(request) or "", 140))
        raise HTTPException(status_code=404)
    request.state.admin_authenticated = True
    trace("admin_ok", ip=client_ip(request), uid=user.uid, user=user.username)
    return user
