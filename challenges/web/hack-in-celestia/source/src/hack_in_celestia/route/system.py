
from __future__ import annotations

from hack_in_celestia.context import local_now

from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import JSONResponse

from hack_in_celestia.context import BLACK_LIST
from hack_in_celestia.model import User
from hack_in_celestia.route.deps import admin_user
from hack_in_celestia.schema import PagePayload
from hack_in_celestia.utils import forbidden_hit
from hack_in_celestia.trace import client_ip, clip, trace, user_agent
import hashlib
import hmac
import re
import time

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

SIGN_TOLERANCE = 60

TITLE_RE = re.compile(r"^[A-Za-z]+$")

def _signature_error(payload: PagePayload) -> bool:
    if abs(int(time.time()) - payload.ts) > SIGN_TOLERANCE:
        return True
    expected = hashlib.sha256((payload.body + str(payload.ts)).encode("utf-8")).hexdigest()
    return not hmac.compare_digest(expected, payload.checksum.lower())

@router.get("/pages/{slug}")
def get_page(
    slug: str,
    request: Request,
    _: User = Depends(admin_user),
) -> dict[str, object]:
    page = _pages(request).get(slug)
    if page is None:
        trace("page_read", ip=client_ip(request), slug=slug, found=False)
        raise HTTPException(status_code=404)
    trace("page_read", ip=client_ip(request), slug=slug, found=True,
          body=clip(page.get("body", "")))
    return {"code": 200, "message": "ok", "data": page}

@router.post("/pages")
def upsert_page(
    payload: PagePayload,
    request: Request,
    user: User = Depends(admin_user),
) -> JSONResponse:
    hit = forbidden_hit(payload.body) or forbidden_hit(payload.title)
    title_bad = TITLE_RE.match(payload.title) is None
    sign_bad = _signature_error(payload)
    trace(
        "mount",
        ip=client_ip(request),
        ua=user_agent(request),
        uid=user.uid,
        slug=payload.slug,
        title=payload.title,
        body=clip(payload.body),
        ts=payload.ts,
        blacklist_hit=hit,
        sign_bad=sign_bad,
        title_bad=title_bad,
        ok=hit is None and not sign_bad and not title_bad,
    )
    if hit is not None or sign_bad or title_bad:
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
        trace("unmount", ip=client_ip(request), slug=slug, found=False)
        raise HTTPException(status_code=404, detail="页面不存在")
    pages.pop(slug)
    trace("unmount", ip=client_ip(request), slug=slug, found=True)
    return JSONResponse({"code": 200, "message": f"/page/{slug} 已卸载"})
