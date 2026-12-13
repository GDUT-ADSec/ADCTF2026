
from __future__ import annotations

from fastapi import APIRouter, Depends, Request, Response
from fastapi.responses import JSONResponse

from hack_in_celestia import context
from hack_in_celestia.model import User, UserStore
from hack_in_celestia.schema import LoginRequest
from hack_in_celestia.utils import issue_token
from hack_in_celestia.route.deps import current_user, get_store
from hack_in_celestia.trace import client_ip, trace, user_agent

router = APIRouter(prefix="/api/auth", tags=["auth"])

@router.post("/login")
def login(
    payload: LoginRequest,
    response: Response,
    request: Request,
    store: UserStore = Depends(get_store),
) -> JSONResponse:
    user = store.authenticate(payload.username.strip(), payload.password)
    trace("login", ip=client_ip(request), ua=user_agent(request),
          user=payload.username.strip(),
          ok=user is not None, uid=user.uid if user else None)
    if user is None:
        return JSONResponse(
            {"code": 401, "message": "账号或口令错误，监测阵列拒绝接入"},
            status_code=401,
        )

    token = issue_token(user)
    result = JSONResponse(
        {
            "code": 200,
            "message": "接入成功",
            "data": {"token": token, "user": user.brief()},
        }
    )
    result.set_cookie(
        "token",
        token,
        max_age=int(context.TOKEN_TTL.total_seconds()),
        httponly=True,
        samesite="lax",
        path="/",
    )
    return result

@router.post("/logout")
def logout(response: Response) -> JSONResponse:
    result = JSONResponse({"code": 200, "message": "已断开接入"})
    result.delete_cookie("token", path="/")
    return result

@router.get("/me")
def me(user: User = Depends(current_user)) -> dict[str, object]:
    return {
        "code": 200,
        "message": "ok",
        "data": {"uid": user.uid, **user.public(), "element": user.element},
    }
