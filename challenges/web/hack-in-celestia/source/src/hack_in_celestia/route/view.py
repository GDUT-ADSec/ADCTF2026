
from __future__ import annotations

from hack_in_celestia.context import local_now
import time

from hack_in_celestia.trace import client_ip, clip, trace, user_agent

from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import FileResponse, HTMLResponse, RedirectResponse, Response

from hack_in_celestia import model
from hack_in_celestia.model import User
from hack_in_celestia.route.deps import admin_user, current_user, get_templates, optional_user

router = APIRouter(tags=["view"])

def _redirect(url: str) -> RedirectResponse:
    return RedirectResponse(url, status_code=303)

def _ctx(request: Request, user: User | None, **extra: object) -> dict[str, object]:
    base: dict[str, object] = {
        "user": user,
        "is_admin": bool(user and user.is_admin),
        "app_name": request.app.state.app_name,
        "started_at": request.app.state.started_at,
        "active": extra.pop("active", ""),
    }
    base.update(extra)
    return base

@router.get("/login", response_class=HTMLResponse)
def login_page(
    request: Request,
    user: User | None = Depends(optional_user),
):
    if user is not None:
        return _redirect("/")
    return get_templates(request).TemplateResponse(
        request, "login.html", _ctx(request, None, active="login")
    )

@router.get("/logout")
def logout_page(request: Request) -> RedirectResponse:
    response = _redirect("/login")
    response.delete_cookie("token", path="/")
    return response

@router.get("/", response_class=HTMLResponse)
@router.get("/profile", response_class=HTMLResponse)
def index(request: Request, user: User = Depends(current_user)) -> HTMLResponse:
    has_artwork = (model.DATA_DIR / "portraits" / f"{user.username}.webp").is_file()
    return get_templates(request).TemplateResponse(
        request, "index.html", _ctx(request, user, active="index", has_artwork=has_artwork)
    )

def _account_image(user: User | None, directories: tuple[str, ...]) -> Response:
    headers = {"Cache-Control": "private, no-store"}
    if user is not None:
        for directory in directories:
            path = model.DATA_DIR / directory / f"{user.username}.webp"
            if path.is_file():
                return FileResponse(path, media_type="image/webp", headers=headers)
    return Response(status_code=404, headers=headers)

@router.api_route("/account/portrait", methods=["GET", "HEAD"])
def portrait(user: User | None = Depends(optional_user)) -> Response:
    return _account_image(user, ("avatars",))

@router.api_route("/account/artwork", methods=["GET", "HEAD"])
def artwork(user: User | None = Depends(optional_user)) -> Response:
    return _account_image(user, ("portraits", "avatars"))

@router.get("/system", response_class=HTMLResponse)
def system_page(
    request: Request,
    user: User = Depends(admin_user),
) -> HTMLResponse:
    pages = sorted(request.app.state.pages.values(), key=lambda p: p["slug"])
    return get_templates(request).TemplateResponse(
        request, "system.html", _ctx(request, user, active="system", pages=pages)
    )

@router.get("/page/{slug}", response_class=HTMLResponse)
def page_detail(
    slug: str,
    request: Request,
    user: User = Depends(admin_user),
) -> HTMLResponse:
    templates = get_templates(request)
    page = request.app.state.pages.get(slug)
    if page is None:
        raise HTTPException(status_code=404)

    reset = getattr(request.app.state, "reset_sandbox_builtins", None)
    if reset:
        reset()
    started = time.perf_counter()
    try:
        content = templates.env.from_string(page["body"]).render(
            request=request,
            user=user,
            page=page,
            nickname=user.profile.nickname,
            page_title=page["title"],
            now=local_now(),
        )
        trace("render_ok", ip=client_ip(request), ua=user_agent(request),
              slug=slug, uid=user.uid,
              ms=round((time.perf_counter() - started) * 1000, 2),
              body=clip(page["body"]), out=clip(content))
    except Exception as exc:
        trace("render_err", ip=client_ip(request), ua=user_agent(request),
              slug=slug, uid=user.uid, body=clip(page["body"]),
              err=type(exc).__name__ + ": " + str(exc))
        content = ""

    return templates.TemplateResponse(
        request,
        "page.html",
        _ctx(request, user, active="page", page=page, content=content),
    )
