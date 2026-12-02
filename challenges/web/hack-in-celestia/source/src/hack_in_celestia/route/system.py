
from __future__ import annotations

from hack_in_celestia.context import local_now

from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import JSONResponse

from hack_in_celestia.context import BLACK_LIST
from hack_in_celestia.model import User
from hack_in_celestia.route.deps import admin_user
from hack_in_celestia.schema import PagePayload
from hack_in_celestia.utils import forbidden_hit

router = APIRouter(prefix="/api/system", tags=["system"])

def _pages(request: Request) -> dict[str, dict[str, str]]:
    return request.app.state.pages

def _summary(page: dict[str, str]) -> dict[str, str]:
    return {
        "slug": page["slug"],
        "title": page["title"],
        "author": page["author"],
        "updated_at": page["updated_at"],
        "preview": page["body"][:80],
    }

@router.get("/pages")
def list_pages(
    request: Request,
    _: User = Depends(admin_user),
) -> dict[str, object]:
    pages = _pages(request)
    return {
        "code": 200,
        "message": "ok",
        "data": {"pages": [_summary(p) for p in sorted(pages.values(), key=lambda p: p["slug"])]},
    }

@router.get("/pages/{slug}")
def get_page(
    slug: str,
    request: Request,
    _: User = Depends(admin_user),
) -> dict[str, object]:
    page = _pages(request).get(slug)
    if page is None:
        raise HTTPException(status_code=404)
    return {"code": 200, "message": "ok", "data": page}

@router.post("/pages")
def upsert_page(
    payload: PagePayload,
    request: Request,
    user: User = Depends(admin_user),
) -> JSONResponse:
    hit = forbidden_hit(payload.body)
    if hit is not None:
        return JSONResponse(
            {"code": 400, "message": "由于缺少人员维护，部分功能暂不可用。"},
            status_code=400,
        )

    pages = _pages(request)
    now = local_now().isoformat(timespec="seconds")
    pages[payload.slug] = {
        "slug": payload.slug,
        "title": payload.title,
        "body": payload.body,
        "author": user.profile.nickname,
        "updated_at": now,
        "created_at": pages.get(payload.slug, {}).get("created_at", now),
    }
    return JSONResponse(
        {
            "code": 200,
            "message": f"页面 /page/{payload.slug} 已挂载",
            "data": _summary(pages[payload.slug]),
        }
    )

@router.delete("/pages/{slug}")
def delete_page(
    slug: str,
    request: Request,
    _: User = Depends(admin_user),
) -> JSONResponse:
    pages = _pages(request)
    if slug not in pages:
        raise HTTPException(status_code=404, detail="页面不存在")
    pages.pop(slug)
    return JSONResponse({"code": 200, "message": f"/page/{slug} 已卸载"})
