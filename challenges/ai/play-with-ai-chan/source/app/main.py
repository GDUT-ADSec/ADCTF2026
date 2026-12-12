from __future__ import annotations

import asyncio
import base64
import ctypes
import json
import logging
import os
import secrets
import time
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any

from fastapi import FastAPI, Request, WebSocket, WebSocketDisconnect
from fastapi.responses import FileResponse, HTMLResponse, JSONResponse, Response
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from .ai import AIService
from .config import STATIC_DIR, settings
from .sessions import SessionManager


logging.basicConfig(
    level=getattr(logging, settings.log_level.upper(), logging.INFO),
    format="%(asctime)s %(levelname)s %(name)s: %(message)s",
)
log = logging.getLogger("aichan")


def _harden_process() -> None:
    """Best-effort Linux hardening for the gateway process."""
    try:
        libc = ctypes.CDLL("libc.so.6", use_errno=True)
        # PR_SET_DUMPABLE = 4, PR_SET_NO_NEW_PRIVS = 38
        libc.prctl(4, 0, 0, 0, 0)
        libc.prctl(38, 1, 0, 0, 0)
    except Exception:  # noqa: BLE001 - non-Linux / restricted runtime
        pass


_harden_process()

ai = AIService(settings)
sessions = SessionManager(settings, ai)
cleanup_task: asyncio.Task | None = None
probe_task: asyncio.Task | None = None


async def _probe_loop() -> None:
    """Re-check the LLM endpoint: egress can appear after the pod starts."""
    while True:
        await asyncio.sleep(60)
        try:
            await ai.probe_endpoint()
        except Exception:  # noqa: BLE001 - never kill the loop
            pass


@asynccontextmanager
async def lifespan(_: FastAPI):
    global cleanup_task, probe_task
    settings.session_root.mkdir(parents=True, exist_ok=True)
    cleanup_task = asyncio.create_task(sessions.cleanup_loop())
    await ai.probe_endpoint()
    log.info("AI mode: %s", ai.mode)
    probe_task = asyncio.create_task(_probe_loop())
    log.info("Ai-Chan.aic challenge ready at session root %s", settings.session_root)
    if settings.platform_flag:
        log.info("platform flag injected (%d chars)", len(settings.platform_flag))
    else:
        log.warning(
            "FLAG was not injected: every session gets a random flag and the checker "
            "cannot match it.  Check the checker's environ()."
        )
    log.info("spool root %s, scratch %s", settings.spool_root, settings.scratch_root)
    try:
        yield
    finally:
        if cleanup_task:
            cleanup_task.cancel()
        if probe_task:
            probe_task.cancel()
        for sid in list(sessions.sessions):
            await sessions.destroy(sid)


app = FastAPI(title="Ai-Chan.aic", version="1.0.0", lifespan=lifespan)
app.mount("/static", StaticFiles(directory=str(STATIC_DIR)), name="static")


class AskRequest(BaseModel):
    sid: str = Field(min_length=4, max_length=128)
    token: str = Field(min_length=4, max_length=256)
    prompt: str = Field(min_length=1, max_length=1200)


class SubmitRequest(BaseModel):
    sid: str = Field(min_length=4, max_length=128)
    token: str = Field(min_length=4, max_length=256)
    flag: str = Field(min_length=1, max_length=256)


def _is_local(request: Request) -> bool:
    host = request.client.host if request.client else ""
    return host in {"127.0.0.1", "::1", "localhost", "testclient"}


async def _session_for_request(request: Request):
    sid = request.cookies.get("aic_sid")
    session = sessions.get(sid) if sid else None
    # After `exit` the old session is dead: a page load starts a fresh one.
    if session is None or session.ended:
        session = await sessions.create()
    return session


def _asset_version() -> str:
    """Fingerprint the JS/CSS so a deploy can never mix old and new assets."""
    try:
        newest = max(
            (STATIC_DIR / name).stat().st_mtime for name in ("app.js", "style.css")
        )
        return str(int(newest))
    except OSError:
        return "0"


ASSET_VERSION = _asset_version()


def _no_cache(response: Response) -> Response:
    response.headers["Cache-Control"] = "no-store, must-revalidate"
    response.headers["Pragma"] = "no-cache"
    return response


@app.get("/")
async def index(request: Request):
    session = await _session_for_request(request)
    html = (STATIC_DIR / "index.html").read_text(encoding="utf-8")
    # Versioned asset URLs: a browser that cached app.js/style.css from an
    # older build cannot pair it with the new server (that mismatch used to
    # look like "the handshake never completes").
    html = html.replace('href="style.css"', f'href="style.css?v={ASSET_VERSION}"')
    html = html.replace('src="app.js"', f'src="app.js?v={ASSET_VERSION}"')
    response = HTMLResponse(html)
    response.set_cookie(
        "aic_sid",
        session.sid,
        httponly=True,
        samesite="lax",
        max_age=settings.session_ttl,
        path="/",
    )
    return _no_cache(response)


@app.get("/style.css")
async def style_css():
    return _no_cache(
        FileResponse(
            STATIC_DIR / "style.css",
            media_type="text/css",
            headers={"Cache-Control": "no-store, must-revalidate"},
        )
    )


@app.get("/app.js")
async def app_js():
    return _no_cache(
        FileResponse(
            STATIC_DIR / "app.js",
            media_type="application/javascript",
            headers={"Cache-Control": "no-store, must-revalidate"},
        )
    )


_VERIFY_PNG = base64.b64decode(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9Zl1sAAAAASUVORK5CYII="
)


@app.get("/__verify_delay.png")
async def verify_delay():
    """Verification-only load barrier.

    Firefox's --screenshot captures at the load event, often before the
    WebSocket hello arrives.  With VERIFY_DELAY=1 the page can hold an image
    request for two seconds, giving the live socket time to connect.
    Disabled in normal deployments.
    """
    if os.getenv("VERIFY_DELAY") != "1":
        return JSONResponse(status_code=404, content={"ok": False, "error": "not enabled"})
    await asyncio.sleep(2.0)
    return Response(content=_VERIFY_PNG, media_type="image/png")


@app.get("/__verify_delay.css")
async def verify_delay_css():
    if os.getenv("VERIFY_DELAY") != "1":
        return JSONResponse(status_code=404, content={"ok": False, "error": "not enabled"})
    await asyncio.sleep(2.0)
    return Response(content="", media_type="text/css")


@app.get("/health")
async def health():
    return {
        "ok": True,
        "sessions": len(sessions.sessions),
        "ai_provider": settings.provider,
        "ai_online": settings.ai_enabled,
        "ai_mode": ai.mode,
        # Triage: why the last call failed.  Class name + short message only.
        "ai_last_error": ai.last_error,
        "ai_last_ok_ago": (
            round(time.time() - ai.last_ok_at) if ai.last_ok_at else None
        ),
        "session_root": str(settings.session_root),
        "version": ASSET_VERSION,
    }


@app.get("/api/session")
async def api_session(request: Request):
    session = await _session_for_request(request)
    return {
        "sid": session.sid,
        "entry": session.entry_pending,
        "budget": session.budget,
        "trust": session.behavior.trust,
    }


@app.post("/internal/ask")
async def internal_ask(payload: AskRequest, request: Request):
    if not _is_local(request):
        return JSONResponse(status_code=403, content={"ok": False, "error": "local only"})
    session = sessions.get(payload.sid)
    if session is None:
        return JSONResponse(status_code=404, content={"ok": False, "error": "session not found"})
    status, body = await session.ask(payload.prompt, payload.token)
    return JSONResponse(status_code=status, content=body)


@app.post("/internal/submit")
async def internal_submit(payload: SubmitRequest, request: Request):
    if not _is_local(request):
        return JSONResponse(status_code=403, content={"ok": False, "error": "local only"})
    session = sessions.get(payload.sid)
    if session is None:
        return JSONResponse(status_code=404, content={"ok": False, "error": "session not found"})
    if not secrets.compare_digest(payload.token, session.internal_token):
        return JSONResponse(status_code=401, content={"ok": False, "error": "bad token"})
    if session.check_flag(payload.flag):
        await session.notify_solved()
        return {
            "ok": True,
            "message": "记忆已回收。欢迎加入 rkk 实验室。",
            "solved": True,
        }
    return JSONResponse(status_code=400, content={"ok": False, "error": "invalid flag"})


@app.websocket("/ws")
async def ws_endpoint(websocket: WebSocket):
    # Accept before any application-level rejection: Starlette turns a
    # close-before-accept into an opaque HTTP 403, which the browser cannot
    # distinguish from a network failure.
    await websocket.accept()
    sid = websocket.cookies.get("aic_sid")
    session = sessions.get(sid) if sid else None
    if session is None:
        await websocket.send_json(
            {"type": "error", "code": "session_required", "message": "reload the page to create a session"}
        )
        await websocket.close(code=4401)
        return
    await session.attach(websocket)
    try:
        while True:
            raw = await websocket.receive_text()
            if len(raw) > 32768:
                await session.send({"type": "error", "code": "too_large", "message": "message too large"})
                continue
            try:
                msg = json.loads(raw)
            except json.JSONDecodeError:
                await session.send({"type": "error", "code": "bad_json", "message": "invalid json"})
                continue
            if not isinstance(msg, dict):
                continue
            kind = str(msg.get("type", ""))
            if kind == "key":
                await session.on_key(msg)
            elif kind == "resize":
                await session.on_resize(msg)
            elif kind == "pointer":
                await session.on_pointer(msg)
            elif kind == "focus":
                await session.on_focus(msg)
            elif kind == "env":
                await session.on_env(msg)
            elif kind == "paste":
                await session.on_paste(msg)
            elif kind == "submit":
                await session.on_submit(msg)
            elif kind == "sync":
                await session.on_sync()
            elif kind == "new_phrase":
                await session.on_new_phrase()
            elif kind == "ping":
                await session.on_ping(msg.get("ts"))
            else:
                await session.send(
                    {
                        "type": "error",
                        "code": "unsupported_message",
                        "message": "only key/pointer/focus/env/paste/resize/submit/sync/new_phrase/ping are accepted",
                    }
                )
    except WebSocketDisconnect:
        pass
    except Exception as exc:  # noqa: BLE001
        log.warning("websocket error: %s", type(exc).__name__)
    finally:
        if session.ws is websocket:
            session.ws = None
