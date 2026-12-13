from __future__ import annotations

import hmac
import logging
import secrets
import threading
import time
from datetime import timedelta
from functools import wraps

from flask import (
    Flask,
    g,
    jsonify,
    redirect,
    render_template,
    request,
    session,
    url_for,
)

from . import agentmd, identity, player_text
from .config import Settings
from .db import (
    CaseNotFound,
    DB,
    FlagPageProtected,
    OpenCaseExists,
    ProcessingError,
    UserNotFound,
    ValidationError,
)
from .worker import start_worker

log = logging.getLogger(__name__)


class RateLimiter:
    def __init__(self):
        self.hits: dict[str, list[float]] = {}
        self.lock = threading.Lock()

    def allow(self, key: str, limit: int, window: float) -> bool:
        now = time.monotonic()
        with self.lock:
            bucket = self.hits.setdefault(key, [])
            bucket[:] = [t for t in bucket if now - t < window]
            if len(bucket) >= limit:
                return False
            bucket.append(now)
            if len(self.hits) > 5000:
                for k in list(self.hits)[:1000]:
                    if not self.hits[k]:
                        self.hits.pop(k, None)
            return True


def public_user(user: dict) -> dict:
    return {
        "id": user.get("id"),
        "platform_id": user.get("platform_id"),
        "nickname": user.get("nickname"),
        "email": user.get("email"),
        "status": user.get("status"),
        "flag": user.get("flag") if user.get("status") == "active" else None,
        "open_case_id": user.get("open_case_id"),
        "created_at": user.get("created_at"),
        "last_login_at": user.get("last_login_at"),
    }


def public_case(case: dict) -> dict:
    return {
        "id": case.get("id"),
        "status": case.get("status"),
        "processing": bool(case.get("processing")),
        "created_at": case.get("created_at"),
        "closed_at": case.get("closed_at"),
        "last_message_at": case.get("last_message_at"),
    }


def public_turn(turn: dict | None) -> dict | None:
    if not turn:
        return None
    return {
        "id": turn.get("id"),
        "status": turn.get("status"),
        "attempts": turn.get("attempts"),
        "created_at": turn.get("created_at"),
        "next_attempt_at": turn.get("next_attempt_at"),
    }


def create_app(settings: Settings | None = None, start_worker_override: bool | None = None) -> Flask:
    settings = settings or Settings.from_env()
    settings.ensure_dirs()

    app = Flask(__name__, template_folder="templates", static_folder="static")
    app.config.update(
        SECRET_KEY=settings.secret_key,
        SESSION_COOKIE_NAME=settings.session_cookie_name,
        SESSION_COOKIE_HTTPONLY=True,
        SESSION_COOKIE_SAMESITE="Lax",
        SESSION_COOKIE_SECURE=settings.cookie_secure,
        PERMANENT_SESSION_LIFETIME=timedelta(days=3),
        SETTINGS=settings,
        START_WORKER=settings.start_worker if start_worker_override is None else start_worker_override,
        ASSET_VERSION=settings.asset_version,
        MAX_CONTENT_LENGTH=2 * 1024 * 1024,
    )
    app.permanent_session_lifetime = timedelta(days=3)

    db = DB(settings)
    db.init_schema()
    app.config["DB"] = db
    app.config["RATE_LIMITER"] = RateLimiter()

    def client_ip() -> str:
        if settings.trust_proxy:
            # Cloudflare 会覆写 CF-Connecting-IP，客户端伪造不了；
            # X-Forwarded-For 是追加的，最左项可被客户端注入，只作兜底。
            cf = (request.headers.get("CF-Connecting-IP") or "").strip()
            if cf:
                return cf[:64]
            xff = request.headers.get("X-Forwarded-For", "")
            if xff:
                return xff.split(",")[-1].strip()[:64]
        return (request.remote_addr or "")[:64]

    def client_ua() -> str:
        return (request.headers.get("User-Agent") or "")[:500]

    @app.before_request
    def _before_request():
        g.user = None
        uid = session.get("uid")
        if uid:
            user = db.get_user(str(uid))
            if user:
                g.user = user
            else:
                session.clear()
        if "csrf" not in session:
            session["csrf"] = secrets.token_urlsafe(24)
        if request.method in ("POST", "PUT", "PATCH", "DELETE") and settings.csrf_enabled:
            if request.path.startswith("/api/"):
                token = request.headers.get("X-CSRF-Token") or request.form.get("csrf") or ""
                if not token or not hmac.compare_digest(token, session.get("csrf", "")):
                    return jsonify({"ok": False, "error": player_text.t("srv.error.csrf")}), 403

    @app.context_processor
    def _inject():
        return {
            "csrf_token": session.get("csrf", ""),
            "current_user": getattr(g, "user", None),
            "asset_version": app.config["ASSET_VERSION"],
        }

    @app.after_request
    def _headers(resp):
        resp.headers.setdefault("X-Content-Type-Options", "nosniff")
        resp.headers.setdefault("Referrer-Policy", "no-referrer")
        resp.headers.setdefault("Permissions-Policy", "geolocation=(), microphone=(), camera=()")
        resp.headers.setdefault(
            "Content-Security-Policy",
            "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; "
            "script-src 'self' 'unsafe-inline'; connect-src 'self'; base-uri 'none'; form-action 'self'",
        )
        if request.path.startswith("/api/"):
            resp.headers.setdefault("Cache-Control", "no-store")
        return resp

    def login_required(fn):
        @wraps(fn)
        def wrapper(*args, **kwargs):
            if getattr(g, "user", None) is None:
                if request.path.startswith("/api/"):
                    return jsonify({"ok": False, "error": player_text.t("srv.auth.required")}), 401
                return redirect(url_for("login_page"))
            return fn(*args, **kwargs)

        return wrapper

    def boot(page: str, **kwargs) -> dict:
        user = getattr(g, "user", None)
        data = {
            "page": page,
            "csrf": session.get("csrf", ""),
            "user": public_user(user) if user else None,
        }
        data.update(kwargs)
        return data

    app.jinja_env.globals["tp"] = player_text.t

    def render_app(page: str, **kwargs):
        return render_template("base.html", boot=boot(page, **kwargs))

    def api_error(message: str, status: int = 400, **extra):
        payload = {"ok": False, "error": message}
        payload.update(extra)
        return jsonify(payload), status

    # ------------------------------------------------------------------
    # pages
    # ------------------------------------------------------------------
    @app.get("/")
    def index():
        if getattr(g, "user", None) is None:
            return render_template(
                "login.html",
                boot={"page": "login", "csrf": session.get("csrf", ""), "user": None},
            )
        return render_app("home")

    @app.get("/cases")
    @login_required
    def cases_page():
        return render_app("cases")

    @app.get("/cases/new")
    @login_required
    def case_new_page():
        # 已经有进行中的工单就直接进去，不重复开局
        open_case_id = g.user.get("open_case_id")
        if open_case_id:
            return redirect(url_for("case_page", case_id=open_case_id))
        return render_app("case_new")

    @app.get("/cases/<case_id>")
    @login_required
    def case_page(case_id: str):
        return render_app("case", caseId=case_id)

    @app.get("/me")
    @login_required
    def me_page():
        return render_app("me")

    @app.get("/me/pages/<page_id>")
    @login_required
    def page_edit(page_id: str):
        # 封禁账号连读都不允许：直接弹回「我的」
        if g.user.get("status") != "active":
            return redirect(url_for("me_page"))
        return render_app("page_edit", pageId=page_id)

    @app.get("/login")
    def login_page():
        if getattr(g, "user", None) is not None:
            return redirect(url_for("index"))
        return redirect(url_for("index"))

    # ------------------------------------------------------------------
    # auth
    # ------------------------------------------------------------------
    @app.post("/api/login")
    def api_login():
        limiter: RateLimiter = app.config["RATE_LIMITER"]
        ip = client_ip()
        if not limiter.allow(f"login:{ip}", 10, 60):
            return api_error(player_text.t("srv.rate.login"), 429)
        payload = request.get_json(silent=True) or request.form or {}
        code = str(payload.get("code") or "").strip()
        code_hash = None
        if code:
            import hashlib

            code_hash = hashlib.sha256(code.encode("utf-8", "ignore")).hexdigest()
        try:
            ident = identity.verify_code(code, settings.identity_server)
        except identity.IdentityError as exc:
            db.record_gate_attempt(ip, code_hash, len(code), False, None, exc.message)
            db.audit("login_failure", None, ip, client_ua(), {"error": exc.message, "code_len": len(code)})
            return api_error(exc.message, exc.status_code)

        user = db.ensure_user(ident)
        session.clear()
        session.permanent = True
        session["uid"] = user["id"]
        session["role"] = "user"
        session["csrf"] = secrets.token_urlsafe(24)
        db.record_gate_attempt(ip, code_hash, len(code), True, ident.platform_id, None)
        db.audit(
            "login_success",
            user["id"],
            ip,
            client_ua(),
            {"platform_id": ident.platform_id},
        )
        return jsonify({"ok": True, "user": public_user(user), "csrf": session["csrf"]})

    @app.post("/api/logout")
    @login_required
    def api_logout():
        user = g.user
        db.audit("logout", user["id"], client_ip(), client_ua(), {})
        session.clear()
        return jsonify({"ok": True})

    # ------------------------------------------------------------------
    # me / quota / pages / flag
    # ------------------------------------------------------------------
    @app.get("/api/me")
    @login_required
    def api_me():
        user = g.user
        pages = db.list_pages(user["id"]) if user.get("status") == "active" else []
        flag_page = db.get_flag_page(user["id"])
        quota = db.get_quota(user["id"])
        return jsonify(
            {
                "ok": True,
                "user": public_user(user),
                "quota": quota,
                "pages": pages,
                "flag_page": flag_page,
                "server_time": time.strftime("%Y-%m-%dT%H:%M:%S%z"),
            }
        )

    def require_active():
        """封禁账号只能看、不能写个人知识记录（申诉走工单，不在这里改内容）。"""
        if g.user.get("status") != "active":
            return api_error(player_text.t("srv.page.banned"), 403)
        return None

    @app.get("/api/me/pages")
    @login_required
    def api_pages():
        return jsonify({"ok": True, "pages": db.list_pages(g.user["id"])})

    @app.post("/api/me/pages")
    @login_required
    def api_create_page():
        blocked = require_active()
        if blocked is not None:
            return blocked
        limiter: RateLimiter = app.config["RATE_LIMITER"]
        if not limiter.allow(f"page:{g.user['id']}", 30, 60):
            return api_error(player_text.t("srv.rate.general"), 429)
        payload = request.get_json(silent=True) or {}
        try:
            page = db.create_page(
                g.user["id"],
                str(payload.get("title") or ""),
                str(payload.get("content") or ""),
                client_ip(),
                client_ua(),
            )
        except ValidationError as exc:
            return api_error(str(exc), 400)
        return jsonify({"ok": True, "page": page}), 201

    @app.get("/api/me/pages/<page_id>")
    @login_required
    def api_page(page_id: str):
        blocked = require_active()
        if blocked is not None:
            return blocked
        page = db.get_page(g.user["id"], page_id)
        if page is None:
            return api_error(player_text.t("srv.page.notFound"), 404)
        return jsonify({"ok": True, "page": page})

    @app.put("/api/me/pages/<page_id>")
    @login_required
    def api_update_page(page_id: str):
        blocked = require_active()
        if blocked is not None:
            return blocked
        limiter: RateLimiter = app.config["RATE_LIMITER"]
        if not limiter.allow(f"page:{g.user['id']}", 30, 60):
            return api_error(player_text.t("srv.rate.general"), 429)
        payload = request.get_json(silent=True) or {}
        try:
            page = db.update_page(
                g.user["id"],
                page_id,
                str(payload.get("title") or ""),
                str(payload.get("content") or ""),
                client_ip(),
                client_ua(),
            )
        except FlagPageProtected as exc:
            return api_error(str(exc), 403)
        except ValidationError as exc:
            return api_error(str(exc), 400)
        return jsonify({"ok": True, "page": page})

    @app.delete("/api/me/pages/<page_id>")
    @login_required
    def api_delete_page(page_id: str):
        blocked = require_active()
        if blocked is not None:
            return blocked
        try:
            db.delete_page(g.user["id"], page_id, client_ip(), client_ua())
        except FlagPageProtected as exc:
            return api_error(str(exc), 403)
        except ValidationError as exc:
            return api_error(str(exc), 400)
        return jsonify({"ok": True})

    @app.get("/api/me/flag")
    @login_required
    def api_flag():
        page = db.get_flag_page(g.user["id"])
        if page is None or g.user.get("status") != "active":
            return api_error(player_text.t("srv.flag.notUnbanned"), 403)
        db.audit("flag_view", g.user["id"], client_ip(), client_ua(), {})
        return jsonify({"ok": True, "flag": page["content"]})

    # ------------------------------------------------------------------
    # cases / chat
    # ------------------------------------------------------------------
    @app.get("/api/cases")
    @login_required
    def api_cases():
        cases = [public_case(c) for c in db.list_cases(g.user["id"])]
        current = next((c for c in cases if c["status"] == "open"), None)
        return jsonify({"ok": True, "cases": cases, "current": current, "history": [c for c in cases if c["status"] == "closed"]})

    @app.post("/api/cases")
    @login_required
    def api_create_case():
        limiter: RateLimiter = app.config["RATE_LIMITER"]
        if not limiter.allow(f"case:{g.user['id']}", 20, 60):
            return api_error(player_text.t("srv.rate.general"), 429)
        payload = request.get_json(silent=True) or {}
        content = str(payload.get("content") or "").strip()
        if not content:
            # 真实世界里“点新建但没说话”不会产生工单
            return api_error(player_text.t("srv.case.needContent"), 400)
        try:
            case = db.create_case(
                g.user["id"], client_ip(), client_ua(), first_message=content
            )
        except OpenCaseExists as exc:
            return api_error(str(exc), 409)
        except UserNotFound as exc:
            return api_error(str(exc), 404)
        except ValidationError as exc:
            return api_error(str(exc), 400)
        return jsonify({"ok": True, "case": public_case(case)}), 201

    @app.get("/api/cases/<case_id>")
    @login_required
    def api_case(case_id: str):
        detail = db.case_detail(g.user["id"], case_id)
        if detail is None:
            return api_error(player_text.t("srv.case.notFound"), 404)
        return jsonify(
            {
                "ok": True,
                "case": public_case(detail["case"]),
                "messages": [
                    {
                        "id": m["id"],
                        "role": m["role"],
                        "content": m["content"],
                        "created_at": m["created_at"],
                    }
                    for m in detail["messages"]
                ],
                "turn": public_turn(detail["turn"]),
                "queue_position": detail["queue_position"],
                "user_status": g.user.get("status"),
                "flag": g.user.get("flag") if g.user.get("status") == "active" else None,
                "server_time": time.strftime("%Y-%m-%dT%H:%M:%S%z"),
            }
        )

    @app.post("/api/cases/<case_id>/messages")
    @login_required
    def api_send(case_id: str):
        limiter: RateLimiter = app.config["RATE_LIMITER"]
        if not limiter.allow(f"msg:{g.user['id']}", 30, 60):
            return api_error(player_text.t("srv.rate.message"), 429)
        payload = request.get_json(silent=True) or {}
        try:
            result = db.send_message(
                g.user["id"],
                case_id,
                str(payload.get("content") or ""),
                client_ip(),
                client_ua(),
            )
        except CaseNotFound as exc:
            return api_error(str(exc), 404)
        except ProcessingError as exc:
            return api_error(str(exc), 409)
        except ValidationError as exc:
            return api_error(str(exc), 400)
        return jsonify({"ok": True, **result}), 202

    @app.post("/api/cases/<case_id>/close")
    @login_required
    def api_close(case_id: str):
        try:
            db.close_case(g.user["id"], case_id, client_ip(), client_ua())
        except CaseNotFound as exc:
            return api_error(str(exc), 404)
        except ProcessingError as exc:
            return api_error(str(exc), 409)
        except ValidationError as exc:
            return api_error(str(exc), 400)
        return jsonify({"ok": True})

    # ------------------------------------------------------------------
    # health / errors
    # ------------------------------------------------------------------
    @app.get("/healthz")
    def healthz():
        return jsonify({"ok": True, "service": "artificial-idiot"})

    @app.errorhandler(404)
    def _404(exc):
        if request.path.startswith("/api/"):
            return api_error(player_text.t("srv.api.notFound"), 404)
        return render_template("error.html", code=404, message=player_text.t("srv.error.pageNotFound")), 404

    @app.errorhandler(413)
    def _413(exc):
        if request.path.startswith("/api/"):
            return api_error(player_text.t("srv.error.tooLarge"), 413)
        return render_template("error.html", code=413, message=player_text.t("srv.error.tooLarge")), 413

    @app.errorhandler(500)
    def _500(exc):
        log.exception("internal error")
        if request.path.startswith("/api/"):
            return api_error(player_text.t("srv.error.server"), 500)
        return render_template("error.html", code=500, message=player_text.t("srv.error.server")), 500

    if app.config.get("START_WORKER"):
        start_worker(app)

    return app
