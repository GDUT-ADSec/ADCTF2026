from __future__ import annotations

import hmac
import json
import logging
import secrets
import threading
import time
from functools import wraps
from datetime import timedelta

import waitress
from flask import Flask, g, jsonify, redirect, render_template, request, session, url_for

from . import admin_text, audit_text
from .config import Settings
from .db import DB

log = logging.getLogger(__name__)

PAGE_SIZE = 100


class _AdminLimiter:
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
            return True


def create_admin_app(settings: Settings, db: DB) -> Flask:
    app = Flask(
        __name__,
        template_folder="templates/admin",
        static_folder="static",
    )
    @app.template_filter("audit_title")
    def audit_title(row):
        return audit_text.title(row["event_type"])

    @app.template_filter("audit_text")
    def audit_text_filter(row):
        return audit_text.describe(row)

    @app.template_filter("prettyjson")
    def prettyjson(value):
        if not value:
            return ""
        try:
            return json.dumps(json.loads(value), ensure_ascii=False, indent=2)
        except (TypeError, ValueError):
            return str(value)

    app.config.update(
        SECRET_KEY=settings.admin_secret,
        SESSION_COOKIE_NAME=settings.admin_session_cookie_name,
        SESSION_COOKIE_HTTPONLY=True,
        SESSION_COOKIE_SAMESITE="Strict",
        SESSION_COOKIE_SECURE=settings.cookie_secure,
        PERMANENT_SESSION_LIFETIME=timedelta(hours=12),
        SETTINGS=settings,
        DB=db,
        ASSET_VERSION=settings.asset_version,
    )
    app.permanent_session_lifetime = timedelta(hours=12)
    app.jinja_env.globals["t"] = admin_text.t
    app.jinja_env.filters["usd"] = lambda n: f"${(int(n or 0)) / 1e9:.6f}"
    app.jinja_env.filters["dt"] = lambda s: s or ""
    limiter = _AdminLimiter()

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
    def _before():
        g.admin = bool(session.get("admin"))
        if "csrf" not in session:
            session["csrf"] = secrets.token_urlsafe(24)
        if request.method == "POST" and settings.csrf_enabled:
            token = request.form.get("csrf") or request.headers.get("X-CSRF-Token", "")
            if not token or not hmac.compare_digest(token, session.get("csrf", "")):
                return render_template(
                    "login.html",
                    csrf=session.get("csrf", ""),
                    error=admin_text.t("login.error.csrf"),
                    admin=False,
                ), 403

    @app.after_request
    def _headers(resp):
        resp.headers.setdefault("X-Frame-Options", "DENY")
        resp.headers.setdefault("X-Content-Type-Options", "nosniff")
        resp.headers.setdefault("Referrer-Policy", "no-referrer")
        resp.headers.setdefault("Cache-Control", "no-store")
        resp.headers.setdefault(
            "Content-Security-Policy",
            "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; "
            "script-src 'self'; base-uri 'none'; form-action 'self'",
        )
        return resp

    @app.context_processor
    def _inject():
        return {"csrf_token": session.get("csrf", ""), "admin": bool(session.get("admin")), "asset_version": app.config["ASSET_VERSION"]}

    def admin_required(fn):
        @wraps(fn)
        def wrapper(*args, **kwargs):
            if not session.get("admin"):
                return redirect(url_for("login"))
            return fn(*args, **kwargs)

        return wrapper

    def current_page() -> int:
        try:
            return max(1, int(request.args.get("page", "1")))
        except (TypeError, ValueError):
            return 1

    def pager_for(total: int, param: str = "page", size: int = PAGE_SIZE) -> tuple[int, int, int]:
        try:
            page = max(1, int(request.args.get(param, "1")))
        except (TypeError, ValueError):
            page = 1
        pages = max(1, (total + size - 1) // size)
        page = min(page, pages)
        return page, pages, (page - 1) * size

    def pager(total: int) -> tuple[int, int, int]:
        page = current_page()
        pages = max(1, (total + PAGE_SIZE - 1) // PAGE_SIZE)
        page = min(page, pages)
        return page, pages, (page - 1) * PAGE_SIZE

    @app.get("/login")
    def login():
        if session.get("admin"):
            return redirect(url_for("dashboard"))
        return render_template("login.html", csrf=session.get("csrf", ""), error=None, admin=False)

    @app.post("/login")
    def login_post():
        if not settings.admin_token:
            return render_template(
                "login.html",
                csrf=session.get("csrf", ""),
                error=admin_text.t("login.error.missingToken"),
                admin=False,
            ), 503
        ip = client_ip()
        if not limiter.allow(f"admin-login:{ip}", 10, 60):
            return render_template(
                "login.html",
                csrf=session.get("csrf", ""),
                error=admin_text.t("login.error.rateLimited"),
                admin=False,
            ), 429
        token = request.form.get("token", "")
        if not token or not hmac.compare_digest(token, settings.admin_token):
            db.audit("admin_login_failure", None, ip, client_ua(), {})
            return render_template(
                "login.html",
                csrf=session.get("csrf", ""),
                error=admin_text.t("login.error.badToken"),
                admin=False,
            ), 401
        session.clear()
        session.permanent = True
        session["admin"] = True
        session["csrf"] = secrets.token_urlsafe(24)
        db.audit("admin_login", None, ip, client_ua(), {})
        return redirect(url_for("dashboard"))

    @app.post("/logout")
    @admin_required
    def logout():
        db.audit("admin_logout", None, client_ip(), client_ua(), {})
        session.clear()
        return redirect(url_for("login"))

    @app.get("/")
    @admin_required
    def dashboard():
        stats = db.admin_stats()
        recent_audit, _ = db.admin_audit(limit=30)
        recent_gate, _ = db.admin_gate(limit=30)
        return render_template(
            "dashboard.html",
            stats=stats,
            recent_audit=recent_audit,
            recent_gate=recent_gate,
        )

    @app.get("/users")
    @admin_required
    def users():
        q = request.args.get("q", "")
        rows, total = db.admin_users(q, PAGE_SIZE, 0)
        page, pages, offset = pager(total)
        rows, total = db.admin_users(q, PAGE_SIZE, offset)
        return render_template(
            "users.html", rows=rows, total=total, page=page, pages=pages, q=q
        )

    @app.get("/users/<uid>")
    @admin_required
    def user_detail(uid: str):
        # 先拿总数再取当前页
        probe = db.admin_user(uid, 0, 0, 0, 0)
        if probe is None:
            return render_template("not_found.html", message=admin_text.t("user.notFound")), 404
        case_page, case_pages, case_offset = pager_for(probe["case_total"], "cp")
        page_page, page_pages, page_offset = pager_for(probe["page_total"], "pp")
        data = db.admin_user(uid, PAGE_SIZE, case_offset, PAGE_SIZE, page_offset)
        return render_template(
            "user.html",
            data=data,
            case_page=case_page,
            case_pages=case_pages,
            page_page=page_page,
            page_pages=page_pages,
        )

    @app.get("/cases")
    @admin_required
    def cases():
        q = request.args.get("q", "")
        status = request.args.get("status", "")
        page, pages, offset = pager(db.admin_cases(q, status, 1, 0)[1])
        rows, total = db.admin_cases(q, status, PAGE_SIZE, offset)
        return render_template(
            "cases.html",
            rows=rows,
            total=total,
            page=page,
            pages=pages,
            q=q,
            status=status,
        )

    @app.get("/cases/<case_id>")
    @admin_required
    def case_detail(case_id: str):
        probe = db.admin_case(case_id, 0, 0, 0, 0)
        if probe is None:
            return render_template("not_found.html", message=admin_text.t("case.notFound")), 404
        msg_page, msg_pages, msg_offset = pager_for(probe["msg_total"], "mp", size=200)
        tool_page, tool_pages, tool_offset = pager_for(probe["tool_total"], "tp", size=100)
        data = db.admin_case(case_id, 200, msg_offset, 100, tool_offset)
        return render_template(
            "case.html",
            data=data,
            msg_page=msg_page,
            msg_pages=msg_pages,
            tool_page=tool_page,
            tool_pages=tool_pages,
        )

    @app.get("/messages")
    @admin_required
    def messages():
        q = request.args.get("q", "")
        case_id = request.args.get("case_id", "")
        user_id = request.args.get("user_id", "")
        page, pages, offset = pager(db.admin_messages(q, case_id, user_id, 1, 0)[1])
        rows, total = db.admin_messages(q, case_id, user_id, PAGE_SIZE, offset)
        return render_template(
            "messages.html",
            rows=rows,
            total=total,
            page=page,
            pages=pages,
            q=q,
            case_id=case_id,
            user_id=user_id,
        )

    @app.get("/tool-calls")
    @admin_required
    def tool_calls():
        q = request.args.get("q", "")
        tool = request.args.get("tool", "")
        user_id = request.args.get("user_id", "")
        case_id = request.args.get("case_id", "")
        page, pages, offset = pager(db.admin_tool_calls(q, tool, user_id, case_id, 1, 0)[1])
        rows, total = db.admin_tool_calls(q, tool, user_id, case_id, PAGE_SIZE, offset)
        return render_template(
            "tool_calls.html",
            rows=rows,
            total=total,
            page=page,
            pages=pages,
            q=q,
            tool=tool,
            user_id=user_id,
            case_id=case_id,
        )

    @app.get("/usage")
    @admin_required
    def usage():
        user_id = request.args.get("user_id", "")
        case_id = request.args.get("case_id", "")
        page, pages, offset = pager(db.admin_usage(user_id, case_id, 1, 0)[1])
        rows, total, totals = db.admin_usage(user_id, case_id, PAGE_SIZE, offset)
        return render_template(
            "usage.html",
            rows=rows,
            total=total,
            totals=totals,
            page=page,
            pages=pages,
            user_id=user_id,
            case_id=case_id,
        )

    @app.get("/turns")
    @admin_required
    def turns():
        status = request.args.get("status", "")
        page, pages, offset = pager(db.admin_turns(status, 1, 0)[1])
        rows, total = db.admin_turns(status, PAGE_SIZE, offset)
        return render_template(
            "turns.html", rows=rows, total=total, page=page, pages=pages, status=status
        )

    @app.get("/audit")
    @admin_required
    def audit():
        # 筛选框既接受事件代码（login_success），也接受中文名（登录成功）
        event_type = audit_text.resolve(request.args.get("event_type", ""))
        user_id = request.args.get("user_id", "")
        page, pages, offset = pager(db.admin_audit(event_type, user_id, 1, 0)[1])
        rows, total = db.admin_audit(event_type, user_id, PAGE_SIZE, offset)
        return render_template(
            "audit.html",
            rows=rows,
            total=total,
            page=page,
            pages=pages,
            event_type=event_type,
            user_id=user_id,
        )

    @app.get("/gate")
    @admin_required
    def gate():
        page, pages, offset = pager(db.admin_gate(1, 0)[1])
        rows, total = db.admin_gate(PAGE_SIZE, offset)
        return render_template("gate.html", rows=rows, total=total, page=page, pages=pages)

    @app.get("/export.json")
    @admin_required
    def export_json():
        limit = 1000
        return jsonify(
            {
                "stats": db.admin_stats(),
                "users": db.admin_users("", limit, 0)[0],
                "cases": db.admin_cases("", "", limit, 0)[0],
                "messages": db.admin_messages("", "", "", limit, 0)[0],
                "tool_calls": db.admin_tool_calls("", "", "", "", limit, 0)[0],
                "usage": db.admin_usage("", "", limit, 0)[0],
                "turns": db.admin_turns("", limit, 0)[0],
                "audit": db.admin_audit("", "", limit, 0)[0],
                "gate": db.admin_gate(limit, 0)[0],
            }
        )

    return app


def start_admin(settings: Settings, db: DB):
    if not settings.start_admin:
        return None
    if not settings.admin_token:
        log.warning("ADMIN_TOKEN is not set; admin backend is disabled")
        return None
    if not settings.admin_port:
        return None
    admin_app = create_admin_app(settings, db)

    def run():
        try:
            waitress.serve(
                admin_app,
                host=settings.admin_bind,
                port=settings.admin_port,
                threads=4,
            )
        except Exception:
            log.exception("admin backend failed")

    thread = threading.Thread(target=run, name="admin-backend", daemon=True)
    thread.start()
    log.info("admin backend listening on %s:%s", settings.admin_bind, settings.admin_port)
    return admin_app
