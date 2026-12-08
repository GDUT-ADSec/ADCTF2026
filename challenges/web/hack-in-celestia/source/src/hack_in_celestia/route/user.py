
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from fastapi.responses import JSONResponse

from hack_in_celestia.model import User, UserStore
from hack_in_celestia.route.deps import current_user, get_store
from hack_in_celestia.trace import client_ip, trace, user_agent

router = APIRouter(prefix="/api/user", tags=["user"])

@router.get("/profile")
def profile(
    request: Request,
    userid: int = Query(..., description="目标个体的编号"),
    user: User = Depends(current_user),
    store: UserStore = Depends(get_store),
) -> JSONResponse:
    target = store.by_uid(userid)
    if target is None:
        raise HTTPException(status_code=404)
    trace("idor_hit", ip=client_ip(request), ua=user_agent(request),
          caller=user.username,
          caller_uid=user.uid, target_uid=userid, target=target.username)
    return JSONResponse({"code": 200, "message": "ok", "data": target.public()})

@router.get("/me")
def me(user: User = Depends(current_user)) -> dict[str, object]:
    return {
        "code": 200,
        "message": "ok",
        "data": {"uid": user.uid, **user.public(), "element": user.element},
    }
