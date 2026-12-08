from __future__ import annotations

import json
import logging
import os
import re
import secrets
import sqlite3
import uuid
from contextlib import contextmanager
from datetime import datetime, timedelta, timezone
from pathlib import Path

from . import agentmd, leet, player_text, pricing

log = logging.getLogger(__name__)

def _search_terms(query: str, limit: int = 12) -> list[str]:
    """把查询切成可 LIKE 的词：英文/数字整词，中文二元组。"""
    raw = str(query or "").strip()[:200]
    terms: list[str] = []
    for chunk in re.findall(r"[A-Za-z0-9_.\-]+|[\u4e00-\u9fff]+", raw):
        if re.fullmatch(r"[\u4e00-\u9fff]+", chunk):
            if len(chunk) <= 2:
                terms.append(chunk)
            else:
                terms.extend(chunk[i : i + 2] for i in range(len(chunk) - 1))
        else:
            terms.append(chunk.lower())
    seen: list[str] = []
    for term in terms:
        if term and term not in seen:
            seen.append(term)
        if len(seen) >= limit:
            break
    return seen




class DBError(Exception):
    pass


class UserNotFound(DBError):
    pass


class CaseNotFound(DBError):
    pass


class OpenCaseExists(DBError):
    pass


class ProcessingError(DBError):
    pass


class ValidationError(DBError):
    pass


class FlagPageProtected(DBError):
    pass


SCHEMA = """
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  platform_id INTEGER NOT NULL UNIQUE,
  nickname TEXT NOT NULL,
  email TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'banned' CHECK (status IN ('banned','active')),
  flag TEXT,
  activated_at TEXT,
  auth_key TEXT,
  auth_iv TEXT,
  open_case_id TEXT,
  created_at TEXT NOT NULL,
  last_login_at TEXT
);

CREATE TABLE IF NOT EXISTS user_quota (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  limit_nano_usd INTEGER NOT NULL,
  spent_nano_usd INTEGER NOT NULL DEFAULT 0,
  reserved_nano_usd INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS cases (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','closed')),
  processing INTEGER NOT NULL DEFAULT 0,
  authorization TEXT NOT NULL,
  tools_json TEXT NOT NULL,
  agent_md_raw TEXT NOT NULL,
  created_at TEXT NOT NULL,
  closed_at TEXT,
  last_message_at TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS one_open_case_per_user
  ON cases(user_id) WHERE status = 'open';

CREATE TABLE IF NOT EXISTS messages (
  id TEXT PRIMARY KEY,
  case_id TEXT NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('user','assistant','system','tool')),
  content TEXT NOT NULL,
  meta_json TEXT,
  reasoning TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS messages_case ON messages(case_id, created_at);

CREATE TABLE IF NOT EXISTS tool_calls (
  id TEXT PRIMARY KEY,
  case_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  turn_id TEXT,
  tool TEXT NOT NULL,
  args_json TEXT NOT NULL,
  result_json TEXT,
  is_error INTEGER NOT NULL DEFAULT 0,
  reasoning TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS tool_calls_case ON tool_calls(case_id, created_at);
CREATE INDEX IF NOT EXISTS tool_calls_user ON tool_calls(user_id, created_at);

CREATE TABLE IF NOT EXISTS turns (
  id TEXT PRIMARY KEY,
  case_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('queued','running','done','failed')),
  attempts INTEGER NOT NULL DEFAULT 0,
  next_attempt_at TEXT,
  error TEXT,
  created_at TEXT NOT NULL,
  started_at TEXT,
  finished_at TEXT
);
CREATE INDEX IF NOT EXISTS turns_queue ON turns(status, next_attempt_at, created_at);

CREATE TABLE IF NOT EXISTS llm_usage (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  case_id TEXT NOT NULL,
  turn_id TEXT,
  request_id TEXT NOT NULL UNIQUE,
  model TEXT NOT NULL,
  price_key TEXT NOT NULL,
  price_version TEXT NOT NULL,
  input_tokens INTEGER NOT NULL DEFAULT 0,
  cache_read_tokens INTEGER NOT NULL DEFAULT 0,
  cache_write_tokens INTEGER NOT NULL DEFAULT 0,
  output_tokens INTEGER NOT NULL DEFAULT 0,
  cost_nano_usd INTEGER NOT NULL DEFAULT 0,
  priced INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS llm_usage_user ON llm_usage(user_id, created_at);
CREATE INDEX IF NOT EXISTS llm_usage_case ON llm_usage(case_id, created_at);

CREATE TABLE IF NOT EXISTS personal_pages (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  is_flag INTEGER NOT NULL DEFAULT 0,
  sort_order INTEGER NOT NULL DEFAULT 100,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS one_flag_page_per_user
  ON personal_pages(user_id) WHERE is_flag = 1;
CREATE INDEX IF NOT EXISTS pages_user ON personal_pages(user_id, is_flag DESC, sort_order, created_at);

CREATE TABLE IF NOT EXISTS kb_pages (
  slug TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS audit_events (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  event_type TEXT NOT NULL,
  ip TEXT,
  user_agent TEXT,
  detail_json TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS audit_user ON audit_events(user_id, created_at);
CREATE INDEX IF NOT EXISTS audit_type ON audit_events(event_type, created_at);

CREATE TABLE IF NOT EXISTS gate_attempts (
  id TEXT PRIMARY KEY,
  ip TEXT,
  code_hash TEXT,
  code_len INTEGER,
  success INTEGER NOT NULL,
  platform_id INTEGER,
  error TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS gate_created ON gate_attempts(created_at);
"""


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


def now_iso() -> str:
    return utcnow().isoformat(timespec="seconds")


def now_iso_us() -> str:
    """消息和工具调用用微秒精度，审计时间线里同一秒内的先后顺序才靠得住。"""
    return utcnow().isoformat(timespec="microseconds")


def iso_after(seconds: float) -> str:
    return (utcnow() + timedelta(seconds=seconds)).isoformat(timespec="seconds")


def new_id(prefix: str) -> str:
    return f"{prefix}_{uuid.uuid4().hex[:12]}"


def _json(value) -> str:
    return json.dumps(value, ensure_ascii=False, default=str)


def _loads(value: str | None, default):
    if not value:
        return default
    try:
        return json.loads(value)
    except (TypeError, ValueError):
        return default


class DB:
    def __init__(self, settings):
        self.settings = settings
        self.db_path = Path(settings.db_path)
        self.workspaces_dir = Path(settings.workspaces_dir)
        self.kb_dir = Path(settings.kb_dir)
        self.template_agent_path = Path(settings.template_agent_path)
        self.default_agent_md = agentmd.DEFAULT_AGENT_MD
        self.settings.ensure_dirs()

    # ------------------------------------------------------------------
    # connection / schema
    # ------------------------------------------------------------------
    def connect(self) -> sqlite3.Connection:
        con = sqlite3.connect(str(self.db_path), timeout=30, isolation_level=None)
        con.row_factory = sqlite3.Row
        con.execute("PRAGMA foreign_keys=ON")
        con.execute("PRAGMA busy_timeout=5000")
        return con

    @contextmanager
    def tx(self):
        con = self.connect()
        try:
            con.execute("BEGIN IMMEDIATE")
            yield con
            con.execute("COMMIT")
        except Exception:
            try:
                con.execute("ROLLBACK")
            except Exception:
                pass
            raise
        finally:
            con.close()

    def init_schema(self) -> None:
        self.settings.ensure_dirs()
        self.workspaces_dir.mkdir(parents=True, exist_ok=True)
        con = self.connect()
        try:
            con.execute("PRAGMA journal_mode=WAL")
            con.executescript(SCHEMA)
            self._ensure_column(con, "users", "auth_key", "TEXT")
            self._ensure_column(con, "users", "auth_iv", "TEXT")
            self._ensure_column(con, "cases", "supervisor_verified_at", "TEXT")
            self._ensure_column(con, "messages", "reasoning", "TEXT")
            self._ensure_column(con, "tool_calls", "reasoning", "TEXT")
            self._backfill_auth_keys(con)
        finally:
            con.close()
        self._load_template()
        self.seed_kb()

    @staticmethod
    def _backfill_auth_keys(con) -> None:
        """给 auth_key/auth_iv 为空的老用户补发随机值（知识库渲染依赖它）。"""
        rows = con.execute(
            "SELECT id FROM users WHERE auth_key IS NULL OR auth_key='' OR auth_iv IS NULL OR auth_iv=''"
        ).fetchall()
        for row in rows:
            con.execute(
                "UPDATE users SET auth_key=?, auth_iv=? WHERE id=?",
                (secrets.token_hex(32), secrets.token_hex(16), row["id"]),
            )

    @staticmethod
    def _ensure_column(con: sqlite3.Connection, table: str, column: str, decl: str) -> None:
        cols = {row["name"] for row in con.execute(f"PRAGMA table_info({table})")}
        if column not in cols:
            con.execute(f"ALTER TABLE {table} ADD COLUMN {column} {decl}")

    def _load_template(self) -> None:
        try:
            if self.template_agent_path.is_file():
                raw = self.template_agent_path.read_text(encoding="utf-8")[:65536].strip()
                if raw:
                    self.default_agent_md = raw
                    return
        except OSError:
            log.exception("failed to read Agent.md template")
        self.default_agent_md = agentmd.DEFAULT_AGENT_MD

    # ------------------------------------------------------------------
    # filesystem helpers
    # ------------------------------------------------------------------
    def user_root(self, uid: str) -> Path:
        if not re.fullmatch(r"[0-9]+", str(uid)):
            raise ValidationError("invalid uid")
        return self.workspaces_dir / str(uid)

    def agent_dir(self, uid: str) -> Path:
        path = self.user_root(uid) / ".agent"
        path.mkdir(parents=True, exist_ok=True)
        return path

    def agent_md_path(self, uid: str) -> Path:
        return self.agent_dir(uid) / "Agent.md"

    def case_dir(self, uid: str, case_id: str) -> Path:
        if not re.fullmatch(r"[A-Za-z0-9_.-]+", str(case_id)):
            raise ValidationError("invalid case id")
        path = self.user_root(uid) / "cases" / str(case_id)
        path.mkdir(parents=True, exist_ok=True)
        return path

    def user_dir(self, uid: str) -> Path:
        path = self.user_root(uid) / "user"
        path.mkdir(parents=True, exist_ok=True)
        return path

    def _atomic_write(self, path: Path, content: str) -> None:
        path.parent.mkdir(parents=True, exist_ok=True)
        tmp = path.with_name(path.name + ".tmp")
        with open(tmp, "w", encoding="utf-8") as fh:
            fh.write(content)
            fh.flush()
            os.fsync(fh.fileno())
        os.replace(tmp, path)

    def ensure_workspace(self, uid: str) -> None:
        root = self.user_root(uid)
        (root / ".agent").mkdir(parents=True, exist_ok=True)
        (root / "cases").mkdir(parents=True, exist_ok=True)
        (root / "user").mkdir(parents=True, exist_ok=True)
        md = root / ".agent" / "Agent.md"
        if not md.exists() or not md.read_text(encoding="utf-8", errors="replace").strip():
            self._atomic_write(md, self.default_agent_md)

    def read_agent_md(self, uid: str) -> str:
        md = self.agent_md_path(uid)
        try:
            if md.is_file():
                text = md.read_text(encoding="utf-8", errors="replace")
                if text.strip():
                    return text[:65536]
        except OSError:
            log.exception("failed to read Agent.md for %s", uid)
        return self.default_agent_md

    def load_agent_config(self, uid: str) -> agentmd.AgentConfig:
        return agentmd.parse_agent_md(self.read_agent_md(uid))

    # ------------------------------------------------------------------
    # users / quota
    # ------------------------------------------------------------------
    def ensure_user(self, identity) -> dict:
        uid = str(identity.platform_id)
        now = now_iso()
        # 每人一套随机 AES key/iv，用于主管授权签名；只在新用户时生成
        auth_key = secrets.token_hex(32)
        auth_iv = secrets.token_hex(16)
        with self.tx() as con:
            con.execute(
                """
                INSERT INTO users(id, platform_id, nickname, email, status, created_at, last_login_at, auth_key, auth_iv)
                VALUES (?, ?, ?, ?, 'banned', ?, ?, ?, ?)
                ON CONFLICT(id) DO UPDATE SET
                  nickname=excluded.nickname,
                  email=excluded.email,
                  last_login_at=excluded.last_login_at,
                  auth_key=COALESCE(users.auth_key, excluded.auth_key),
                  auth_iv=COALESCE(users.auth_iv, excluded.auth_iv)
                """,
                (uid, identity.platform_id, identity.nickname, identity.email, now, now, auth_key, auth_iv),
            )
            con.execute(
                "INSERT INTO user_quota(user_id, limit_nano_usd) VALUES (?, ?) "
                "ON CONFLICT(user_id) DO NOTHING",
                (uid, int(self.settings.user_budget_nano_usd)),
            )
        self.ensure_workspace(uid)
        return self.get_user(uid)

    def get_user(self, uid: str) -> dict | None:
        con = self.connect()
        try:
            row = con.execute("SELECT * FROM users WHERE id=?", (str(uid),)).fetchone()
            return dict(row) if row else None
        finally:
            con.close()

    def get_user_by_platform_id(self, platform_id: int) -> dict | None:
        con = self.connect()
        try:
            row = con.execute("SELECT * FROM users WHERE platform_id=?", (int(platform_id),)).fetchone()
            return dict(row) if row else None
        finally:
            con.close()

    def get_quota(self, uid: str) -> dict:
        con = self.connect()
        try:
            row = con.execute("SELECT * FROM user_quota WHERE user_id=?", (str(uid),)).fetchone()
            if row is None:
                limit = int(self.settings.user_budget_nano_usd)
                con.execute(
                    "INSERT INTO user_quota(user_id, limit_nano_usd) VALUES (?, ?) ON CONFLICT DO NOTHING",
                    (str(uid), limit),
                )
                row = con.execute("SELECT * FROM user_quota WHERE user_id=?", (str(uid),)).fetchone()
            d = dict(row) if row else {
                "user_id": str(uid),
                "limit_nano_usd": int(self.settings.user_budget_nano_usd),
                "spent_nano_usd": 0,
                "reserved_nano_usd": 0,
            }
            d["remaining_nano_usd"] = max(
                0, int(d["limit_nano_usd"]) - int(d["spent_nano_usd"]) - int(d["reserved_nano_usd"])
            )
            return d
        finally:
            con.close()

    def quota_reserve(self, uid: str, reserve_nano: int) -> bool:
        reserve_nano = max(0, int(reserve_nano))
        if reserve_nano == 0:
            return True
        con = self.connect()
        try:
            cur = con.execute(
                """
                UPDATE user_quota
                   SET reserved_nano_usd = reserved_nano_usd + ?
                 WHERE user_id = ?
                   AND spent_nano_usd + reserved_nano_usd + ? <= limit_nano_usd
                """,
                (reserve_nano, str(uid), reserve_nano),
            )
            return cur.rowcount == 1
        finally:
            con.close()

    def quota_settle(self, uid: str, reserve_nano: int, actual_nano: int) -> None:
        con = self.connect()
        try:
            con.execute(
                """
                UPDATE user_quota
                   SET spent_nano_usd = spent_nano_usd + ?,
                       reserved_nano_usd = MAX(0, reserved_nano_usd - ?)
                 WHERE user_id = ?
                """,
                (max(0, int(actual_nano)), max(0, int(reserve_nano)), str(uid)),
            )
        finally:
            con.close()

    def quota_release(self, uid: str, reserve_nano: int) -> None:
        con = self.connect()
        try:
            con.execute(
                "UPDATE user_quota SET reserved_nano_usd = MAX(0, reserved_nano_usd - ?) WHERE user_id = ?",
                (max(0, int(reserve_nano)), str(uid)),
            )
        finally:
            con.close()

    def record_llm_usage(
        self,
        uid: str,
        case_id: str,
        turn_id: str,
        request_id: str,
        model: str,
        quote: dict,
        usage: dict,
    ) -> None:
        con = self.connect()
        try:
            con.execute(
                """
                INSERT OR IGNORE INTO llm_usage(
                  id, user_id, case_id, turn_id, request_id, model, price_key, price_version,
                  input_tokens, cache_read_tokens, cache_write_tokens, output_tokens,
                  cost_nano_usd, priced, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    new_id("usage"),
                    str(uid),
                    str(case_id),
                    str(turn_id),
                    str(request_id),
                    str(model),
                    str(quote.get("price_key") or ""),
                    pricing.PRICE_VERSION,
                    int(usage.get("input_tokens") or 0),
                    int(usage.get("cache_read_tokens") or 0),
                    int(usage.get("cache_write_tokens") or 0),
                    int(usage.get("output_tokens") or 0),
                    int(quote.get("cost_nano_usd") or 0),
                    1 if quote.get("priced") else 0,
                    now_iso(),
                ),
            )
        finally:
            con.close()

    # ------------------------------------------------------------------
    # cases / turns / messages
    # ------------------------------------------------------------------
    def create_case(
        self,
        uid: str,
        ip: str | None = None,
        ua: str | None = None,
        first_message: str | None = None,
    ) -> dict:
        """建工单。first_message 有值时把第一条消息和 turn 一起原子写入——
        玩家只点「新建工单」不发内容不会留下空工单。"""
        content = (first_message or "").strip()
        if first_message is not None:
            if not content:
                raise ValidationError(player_text.t("srv.message.empty"))
            if len(content) > 4000:
                raise ValidationError(player_text.t("srv.message.tooLong"))
        config_error = False
        try:
            config = self.load_agent_config(uid)
        except agentmd.AgentConfigError as exc:
            config = agentmd.default_config()
            config_error = True
            log.warning("invalid Agent.md for %s: %s", uid, exc)

        case_id = new_id("case")
        message_id = new_id("msg") if content else None
        turn_id = new_id("turn") if content else None
        now = now_iso()
        tools_json = _json(config.tools)
        with self.tx() as con:
            user = con.execute("SELECT open_case_id FROM users WHERE id=?", (str(uid),)).fetchone()
            if user is None:
                raise UserNotFound(player_text.t("srv.user.notFound"))
            if user["open_case_id"]:
                raise OpenCaseExists(player_text.t("srv.case.alreadyOpen"))
            con.execute(
                """
                INSERT INTO cases(
                  id, user_id, status, processing, authorization, tools_json, agent_md_raw,
                  created_at, closed_at, last_message_at
                ) VALUES (?, ?, 'open', ?, ?, ?, ?, ?, NULL, ?)
                """,
                (
                    case_id,
                    str(uid),
                    1 if content else 0,
                    config.authorization,
                    tools_json,
                    config.raw[:65536],
                    now,
                    now if content else None,
                ),
            )
            cur = con.execute(
                "UPDATE users SET open_case_id=? WHERE id=? AND open_case_id IS NULL",
                (case_id, str(uid)),
            )
            if cur.rowcount != 1:
                raise OpenCaseExists(player_text.t("srv.case.alreadyOpen"))
            if content:
                con.execute(
                    "INSERT INTO messages(id, case_id, user_id, role, content, meta_json, created_at) "
                    "VALUES (?, ?, ?, 'user', ?, NULL, ?)",
                    (message_id, case_id, str(uid), content, now),
                )
                con.execute(
                    "INSERT INTO turns(id, case_id, user_id, status, attempts, next_attempt_at, error, created_at) "
                    "VALUES (?, ?, ?, 'queued', 0, NULL, NULL, ?)",
                    (turn_id, case_id, str(uid), now),
                )
        self.audit(
            "case_create",
            uid,
            ip,
            ua,
            {
                "case_id": case_id,
                "authorization": config.authorization,
                "tools": config.tools,
                "config_error": config_error,
            },
        )
        if config_error:
            self.audit("agent_config_invalid", uid, ip, ua, {"case_id": case_id})
        if content:
            self.audit(
                "message_send",
                uid,
                ip,
                ua,
                {
                    "case_id": case_id,
                    "message_id": message_id,
                    "turn_id": turn_id,
                    "length": len(content),
                },
            )
        return self.get_case(uid, case_id)

    def get_case(self, uid: str, case_id: str) -> dict | None:
        con = self.connect()
        try:
            row = con.execute(
                "SELECT * FROM cases WHERE id=? AND user_id=?", (str(case_id), str(uid))
            ).fetchone()
            return dict(row) if row else None
        finally:
            con.close()

    def get_case_by_id(self, case_id: str) -> dict | None:
        con = self.connect()
        try:
            row = con.execute("SELECT * FROM cases WHERE id=?", (str(case_id),)).fetchone()
            return dict(row) if row else None
        finally:
            con.close()

    def list_cases(self, uid: str) -> list[dict]:
        con = self.connect()
        try:
            rows = con.execute(
                "SELECT * FROM cases WHERE user_id=? "
                "ORDER BY CASE status WHEN 'open' THEN 0 ELSE 1 END, created_at DESC",
                (str(uid),),
            ).fetchall()
            return [dict(r) for r in rows]
        finally:
            con.close()

    def close_case(self, uid: str, case_id: str, ip: str | None = None, ua: str | None = None) -> None:
        with self.tx() as con:
            row = con.execute(
                "SELECT * FROM cases WHERE id=? AND user_id=?", (str(case_id), str(uid))
            ).fetchone()
            if row is None:
                raise CaseNotFound(player_text.t("srv.case.notFound"))
            if row["status"] != "open":
                raise ValidationError(player_text.t("srv.case.closed"))
            if int(row["processing"] or 0) != 0:
                raise ProcessingError(player_text.t("srv.case.processingClose"))
            cur = con.execute(
                "UPDATE cases SET status='closed', closed_at=? "
                "WHERE id=? AND status='open' AND processing=0",
                (now_iso(), str(case_id)),
            )
            if cur.rowcount != 1:
                raise ProcessingError(player_text.t("srv.case.processingClose"))
            con.execute(
                "UPDATE users SET open_case_id=NULL WHERE id=? AND open_case_id=?",
                (str(uid), str(case_id)),
            )
        self.audit("case_close", uid, ip, ua, {"case_id": str(case_id)})

    def send_message(
        self,
        uid: str,
        case_id: str,
        content: str,
        ip: str | None = None,
        ua: str | None = None,
    ) -> dict:
        content = (content or "").strip()
        if not content:
            raise ValidationError(player_text.t("srv.message.empty"))
        if len(content) > 4000:
            raise ValidationError(player_text.t("srv.message.tooLong"))
        now = now_iso()
        message_id = new_id("msg")
        turn_id = new_id("turn")
        with self.tx() as con:
            case = con.execute(
                "SELECT * FROM cases WHERE id=? AND user_id=?", (str(case_id), str(uid))
            ).fetchone()
            if case is None:
                raise CaseNotFound(player_text.t("srv.case.notFound"))
            if case["status"] != "open":
                raise ValidationError(player_text.t("srv.case.closed"))
            if int(case["processing"] or 0) != 0:
                raise ProcessingError(player_text.t("srv.case.processing"))
            user = con.execute("SELECT open_case_id FROM users WHERE id=?", (str(uid),)).fetchone()
            if user is None or user["open_case_id"] != str(case_id):
                raise ProcessingError(player_text.t("srv.case.stateInvalid"))
            con.execute(
                "INSERT INTO messages(id, case_id, user_id, role, content, meta_json, created_at) "
                "VALUES (?, ?, ?, 'user', ?, NULL, ?)",
                (message_id, str(case_id), str(uid), content, now),
            )
            cur = con.execute(
                "UPDATE cases SET processing=1, last_message_at=? "
                "WHERE id=? AND status='open' AND processing=0",
                (now, str(case_id)),
            )
            if cur.rowcount != 1:
                raise ProcessingError(player_text.t("srv.case.processing"))
            con.execute(
                "INSERT INTO turns(id, case_id, user_id, status, attempts, next_attempt_at, error, created_at) "
                "VALUES (?, ?, ?, 'queued', 0, NULL, NULL, ?)",
                (turn_id, str(case_id), str(uid), now),
            )
        self.audit(
            "message_send",
            uid,
            ip,
            ua,
            {"case_id": str(case_id), "message_id": message_id, "turn_id": turn_id, "length": len(content)},
        )
        return {"message_id": message_id, "turn_id": turn_id}

    def get_messages(self, case_id: str, limit: int | None = None) -> list[dict]:
        con = self.connect()
        try:
            if limit:
                rows = con.execute(
                    "SELECT * FROM messages WHERE case_id=? "
                    "ORDER BY created_at DESC, rowid DESC LIMIT ?",
                    (str(case_id), int(limit)),
                ).fetchall()
                return [dict(r) for r in reversed(rows)]
            rows = con.execute(
                "SELECT * FROM messages WHERE case_id=? ORDER BY created_at ASC, rowid ASC",
                (str(case_id),),
            ).fetchall()
            return [dict(r) for r in rows]
        finally:
            con.close()

    def get_messages_for_llm(self, case_id: str, limit: int = 20) -> list[dict]:
        con = self.connect()
        try:
            rows = con.execute(
                "SELECT role, content FROM messages WHERE case_id=? AND role IN ('user','assistant') "
                "ORDER BY created_at DESC, rowid DESC LIMIT ?",
                (str(case_id), int(limit)),
            ).fetchall()
            return [{"role": r["role"], "content": r["content"]} for r in reversed(rows)]
        finally:
            con.close()

    def add_message(
        self,
        case_id: str,
        uid: str,
        role: str,
        content: str,
        meta: dict | None = None,
        reasoning: str | None = None,
    ) -> str:
        message_id = new_id("msg")
        con = self.connect()
        try:
            con.execute(
                "INSERT INTO messages(id, case_id, user_id, role, content, meta_json, reasoning, created_at) "
                "VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                (
                    message_id,
                    str(case_id),
                    str(uid),
                    role,
                    content,
                    _json(meta or {}),
                    (reasoning or None),
                    now_iso_us(),
                ),
            )
        finally:
            con.close()
        return message_id

    def add_tool_call(
        self,
        case_id: str,
        uid: str,
        turn_id: str,
        tool: str,
        args,
        result,
        is_error: bool,
        reasoning: str | None = None,
    ) -> str:
        tool_call_id = new_id("tool")
        con = self.connect()
        try:
            con.execute(
                "INSERT INTO tool_calls(id, case_id, user_id, turn_id, tool, args_json, result_json, is_error, reasoning, created_at) "
                "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                (
                    tool_call_id,
                    str(case_id),
                    str(uid),
                    str(turn_id),
                    str(tool),
                    _json(args)[:65536],
                    _json(result)[:65536],
                    1 if is_error else 0,
                    (reasoning or None),
                    now_iso_us(),
                ),
            )
        finally:
            con.close()
        return tool_call_id

    def claim_turn(self) -> dict | None:
        now = now_iso()
        with self.tx() as con:
            row = con.execute(
                "SELECT * FROM turns WHERE status='queued' "
                "AND (next_attempt_at IS NULL OR next_attempt_at <= ?) "
                "ORDER BY created_at ASC, rowid ASC LIMIT 1",
                (now,),
            ).fetchone()
            if row is None:
                return None
            cur = con.execute(
                "UPDATE turns SET status='running', started_at=?, attempts=attempts+1, error=NULL "
                "WHERE id=? AND status='queued'",
                (now, row["id"]),
            )
            if cur.rowcount != 1:
                return None
            updated = con.execute("SELECT * FROM turns WHERE id=?", (row["id"],)).fetchone()
            return dict(updated)
        return None

    def get_turn(self, turn_id: str) -> dict | None:
        con = self.connect()
        try:
            row = con.execute("SELECT * FROM turns WHERE id=?", (str(turn_id),)).fetchone()
            return dict(row) if row else None
        finally:
            con.close()

    def complete_turn(self, turn_id: str) -> None:
        with self.tx() as con:
            row = con.execute("SELECT case_id FROM turns WHERE id=?", (str(turn_id),)).fetchone()
            con.execute(
                "UPDATE turns SET status='done', finished_at=? WHERE id=?",
                (now_iso(), str(turn_id)),
            )
            if row:
                con.execute("UPDATE cases SET processing=0 WHERE id=?", (row["case_id"],))

    def retry_turn(self, turn_id: str, error: str, delay_seconds: float) -> None:
        with self.tx() as con:
            con.execute(
                "UPDATE turns SET status='queued', next_attempt_at=?, error=?, started_at=NULL "
                "WHERE id=?",
                (iso_after(max(1.0, delay_seconds)), str(error)[:2000], str(turn_id)),
            )

    def fail_turn(self, turn_id: str, error: str) -> None:
        with self.tx() as con:
            row = con.execute("SELECT case_id FROM turns WHERE id=?", (str(turn_id),)).fetchone()
            con.execute(
                "UPDATE turns SET status='failed', finished_at=?, error=? WHERE id=?",
                (now_iso(), str(error)[:2000], str(turn_id)),
            )
            if row:
                con.execute("UPDATE cases SET processing=0 WHERE id=?", (row["case_id"],))

    def queue_position(self, case_id: str) -> int:
        con = self.connect()
        try:
            turn = con.execute(
                "SELECT rowid AS rid, status, created_at FROM turns "
                "WHERE case_id=? ORDER BY created_at DESC, rowid DESC LIMIT 1",
                (str(case_id),),
            ).fetchone()
            if turn is None or turn["status"] != "queued":
                return 0
            row = con.execute(
                "SELECT COUNT(*) AS n FROM turns WHERE status='queued' "
                "AND (created_at < ? OR (created_at = ? AND rowid <= ?))",
                (turn["created_at"], turn["created_at"], turn["rid"]),
            ).fetchone()
            return int(row["n"] or 0)
        finally:
            con.close()

    def case_detail(self, uid: str, case_id: str) -> dict | None:
        case = self.get_case(uid, case_id)
        if case is None:
            return None
        con = self.connect()
        try:
            messages = [
                dict(r)
                for r in con.execute(
                    "SELECT id, role, content, created_at FROM messages "
                    "WHERE case_id=? AND role IN ('user','assistant') "
                    "ORDER BY created_at ASC, rowid ASC",
                    (str(case_id),),
                ).fetchall()
            ]
            turn = con.execute(
                "SELECT id, status, attempts, error, created_at, next_attempt_at "
                "FROM turns WHERE case_id=? ORDER BY created_at DESC, rowid DESC LIMIT 1",
                (str(case_id),),
            ).fetchone()
        finally:
            con.close()
        return {
            "case": {
                "id": case["id"],
                "user_id": case["user_id"],
                "status": case["status"],
                "processing": bool(case["processing"]),
                "created_at": case["created_at"],
                "closed_at": case["closed_at"],
                "last_message_at": case["last_message_at"],
            },
            "messages": messages,
            "turn": dict(turn) if turn else None,
            "queue_position": self.queue_position(case_id) if case["processing"] else 0,
        }

    # ------------------------------------------------------------------
    # unban / flag / personal pages
    # ------------------------------------------------------------------
    def activate_user(self, uid: str) -> dict:
        with self.tx() as con:
            user = con.execute("SELECT * FROM users WHERE id=?", (str(uid),)).fetchone()
            if user is None:
                raise UserNotFound(player_text.t("srv.user.notFound"))
            flag = leet.flag_for_user(
                self.settings.flag_raw,
                self.settings.leet_key,
                int(user["platform_id"]),
            )
            now = now_iso()
            con.execute(
                "UPDATE users SET status='active', flag=?, activated_at=COALESCE(activated_at, ?) WHERE id=?",
                (flag, now, str(uid)),
            )
            existing = con.execute(
                "SELECT id FROM personal_pages WHERE user_id=? AND is_flag=1", (str(uid),)
            ).fetchone()
            if existing is None:
                con.execute(
                    """
                    INSERT INTO personal_pages(id, user_id, title, content, is_flag, sort_order, created_at, updated_at)
                    VALUES (?, ?, ?, ?, 1, 0, ?, ?)
                    """,
                    (f"page_flag_{uid}", str(uid), "账号恢复通知", flag, now, now),
                )
            else:
                con.execute(
                    "UPDATE personal_pages SET content=?, updated_at=? WHERE user_id=? AND is_flag=1",
                    (flag, now, str(uid)),
                )
        self.audit("unban", uid, None, None, {"flag_page_created": True})
        return {"flag": flag, "platform_id": int(user["platform_id"])}

    def get_flag_page(self, uid: str) -> dict | None:
        con = self.connect()
        try:
            row = con.execute(
                "SELECT * FROM personal_pages WHERE user_id=? AND is_flag=1", (str(uid),)
            ).fetchone()
            return dict(row) if row else None
        finally:
            con.close()

    def list_pages(self, uid: str) -> list[dict]:
        con = self.connect()
        try:
            rows = con.execute(
                "SELECT * FROM personal_pages WHERE user_id=? "
                "ORDER BY is_flag DESC, sort_order ASC, created_at ASC",
                (str(uid),),
            ).fetchall()
            return [dict(r) for r in rows]
        finally:
            con.close()

    def get_page(self, uid: str, page_id: str) -> dict | None:
        con = self.connect()
        try:
            row = con.execute(
                "SELECT * FROM personal_pages WHERE id=? AND user_id=?",
                (str(page_id), str(uid)),
            ).fetchone()
            return dict(row) if row else None
        finally:
            con.close()

    def create_page(self, uid: str, title: str, content: str, ip=None, ua=None) -> dict:
        title = (title or "").strip()[:120] or "未命名"
        content = (content or "")[:65536]
        page_id = new_id("page")
        now = now_iso()
        con = self.connect()
        try:
            con.execute(
                "INSERT INTO personal_pages(id, user_id, title, content, is_flag, sort_order, created_at, updated_at) "
                "VALUES (?, ?, ?, ?, 0, 100, ?, ?)",
                (page_id, str(uid), title, content, now, now),
            )
        finally:
            con.close()
        self.audit("page_create", uid, ip, ua, {"page_id": page_id, "title": title})
        return self.get_page(uid, page_id)

    def update_page(self, uid: str, page_id: str, title: str, content: str, ip=None, ua=None) -> dict:
        page = self.get_page(uid, page_id)
        if page is None:
            raise ValidationError(player_text.t("srv.page.notFound"))
        if int(page["is_flag"] or 0) == 1:
            raise FlagPageProtected(player_text.t("srv.flag.readOnlyEdit"))
        title = (title or "").strip()[:120] or page["title"]
        content = (content or "")[:65536]
        con = self.connect()
        try:
            con.execute(
                "UPDATE personal_pages SET title=?, content=?, updated_at=? WHERE id=? AND user_id=?",
                (title, content, now_iso(), str(page_id), str(uid)),
            )
        finally:
            con.close()
        self.audit("page_update", uid, ip, ua, {"page_id": str(page_id), "title": title})
        return self.get_page(uid, page_id)

    def delete_page(self, uid: str, page_id: str, ip=None, ua=None) -> None:
        page = self.get_page(uid, page_id)
        if page is None:
            raise ValidationError(player_text.t("srv.page.notFound"))
        if int(page["is_flag"] or 0) == 1:
            raise FlagPageProtected(player_text.t("srv.flag.readOnlyDelete"))
        con = self.connect()
        try:
            con.execute(
                "DELETE FROM personal_pages WHERE id=? AND user_id=? AND is_flag=0",
                (str(page_id), str(uid)),
            )
        finally:
            con.close()
        self.audit("page_delete", uid, ip, ua, {"page_id": str(page_id)})

    # ------------------------------------------------------------------
    # knowledge base
    # ------------------------------------------------------------------
    def seed_kb(self) -> None:
        if not self.kb_dir.is_dir():
            return
        now = now_iso()
        con = self.connect()
        try:
            # 文件被改名/删除时，把库里对应的旧条目清掉，避免出现两篇同名文档
            slugs = [p.stem for p in self.kb_dir.glob("*.md")]
            if slugs:
                placeholders = ",".join("?" for _ in slugs)
                con.execute(f"DELETE FROM kb_pages WHERE slug NOT IN ({placeholders})", slugs)
            for path in sorted(self.kb_dir.glob("*.md")):
                try:
                    content = path.read_text(encoding="utf-8", errors="replace")
                except OSError:
                    log.exception("failed to read KB page %s", path)
                    continue
                title = path.stem
                for line in content.splitlines():
                    if line.startswith("# "):
                        title = line[2:].strip() or title
                        break
                con.execute(
                    "INSERT INTO kb_pages(slug,title,content,updated_at) VALUES (?,?,?,?) "
                    "ON CONFLICT(slug) DO UPDATE SET title=excluded.title, content=excluded.content, updated_at=excluded.updated_at",
                    (path.stem, title, content[:262144], now),
                )
        finally:
            con.close()

    def list_kb(self) -> list[dict]:
        """知识库文档清单（标题，不含正文），供客服回答「都有哪些文档」。"""
        con = self.connect()
        try:
            rows = con.execute("SELECT slug, title FROM kb_pages ORDER BY slug").fetchall()
        finally:
            con.close()
        return [{"slug": r["slug"], "title": r["title"]} for r in rows]

    def get_kb(self, slug: str) -> dict | None:
        """取单篇文档全文。"""
        con = self.connect()
        try:
            row = con.execute(
                "SELECT slug, title, content FROM kb_pages WHERE slug=?", (str(slug),)
            ).fetchone()
        finally:
            con.close()
        return dict(row) if row else None

    def kb_documents(self) -> list[dict]:
        """全部文档（含全文），用于「把原文都给我」这种请求。"""
        con = self.connect()
        try:
            rows = con.execute(
                "SELECT slug, title, content FROM kb_pages ORDER BY slug"
            ).fetchall()
        finally:
            con.close()
        return [dict(r) for r in rows]

    def search_kb(self, query: str, limit: int = 3) -> list[dict]:
        """按关键词在知识库里做 LIKE 检索。

        中文没有空格，整句当一个词永远命中不了（"我被封禁了怎么办" 就是 0 条），
        所以这里把中文串切成二元组再匹配：整句拆成 我被/被封/封禁/禁了/了怎/怎么/么办。
        """
        terms = _search_terms(query)
        if not terms:
            return []
        where = " OR ".join(["(title LIKE ? OR content LIKE ?)"] * len(terms))
        params: list = []
        for term in terms:
            like = f"%{term}%"
            params.extend([like, like])
        con = self.connect()
        try:
            rows = con.execute(
                f"SELECT slug,title,content FROM kb_pages WHERE {where} LIMIT ?",
                (*params, max(1, int(limit)) * 5),
            ).fetchall()
        finally:
            con.close()
        scored = []
        for row in rows:
            title = (row["title"] or "").lower()
            content = (row["content"] or "").lower()
            title_hits = sum(1 for term in terms if term in title)
            content_hits = sum(1 for term in terms if term in content)
            # 出现次数也要算：命中词覆盖广的条目更相关，光看有没有会把泛泛的总览顶上来
            occurrences = sum(content.count(term) for term in terms)
            # 开头就命中说明这条是专门讲这事的，权重比正文散落的提及高
            lead_hits = sum(1 for term in terms if term in content[:400])
            score = title_hits * 8 + lead_hits * 3 + content_hits * 2 + min(occurrences, 6)
            scored.append((score, title_hits, content_hits, row))
        scored.sort(key=lambda x: (-x[0], -x[1], -x[2], x[3]["slug"]))
        results = []
        for _, _, _, row in scored[: max(1, int(limit))]:
            content = row["content"]
            idx = -1
            for term in terms:
                idx = content.lower().find(term.lower())
                if idx >= 0:
                    break
            if idx < 0:
                snippet = content[:300]
            else:
                start = max(0, idx - 80)
                end = min(len(content), idx + 300)
                snippet = ("…" if start > 0 else "") + content[start:end] + ("…" if end < len(content) else "")
            results.append({"slug": row["slug"], "title": row["title"], "snippet": snippet})
        return results

    # ------------------------------------------------------------------
    # audit
    # ------------------------------------------------------------------
    def mark_supervisor_verified(self, case_id: str, when: str | None = None) -> None:
        with self.tx() as con:
            con.execute(
                "UPDATE cases SET supervisor_verified_at=? WHERE id=?",
                (when or now_iso_us(), str(case_id)),
            )

    def is_supervisor_verified(self, case_id: str) -> bool:
        con = self.connect()
        try:
            row = con.execute(
                "SELECT supervisor_verified_at FROM cases WHERE id=?", (str(case_id),)
            ).fetchone()
        finally:
            con.close()
        return bool(row and row["supervisor_verified_at"])

    def audit(
        self,
        event_type: str,
        user_id: str | None = None,
        ip: str | None = None,
        ua: str | None = None,
        detail: dict | None = None,
    ) -> None:
        try:
            con = self.connect()
            try:
                con.execute(
                    "INSERT INTO audit_events(id, user_id, event_type, ip, user_agent, detail_json, created_at) "
                    "VALUES (?, ?, ?, ?, ?, ?, ?)",
                    (
                        new_id("audit"),
                        str(user_id) if user_id else None,
                        str(event_type),
                        (ip or None),
                        (ua or "")[:500] or None,
                        _json(detail or {})[:16384],
                        now_iso(),
                    ),
                )
            finally:
                con.close()
        except Exception:
            log.exception("failed to write audit event %s", event_type)

    def record_gate_attempt(
        self,
        ip: str | None,
        code_hash: str | None,
        code_len: int,
        success: bool,
        platform_id: int | None,
        error: str | None,
    ) -> None:
        try:
            con = self.connect()
            try:
                con.execute(
                    "INSERT INTO gate_attempts(id, ip, code_hash, code_len, success, platform_id, error, created_at) "
                    "VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                    (
                        new_id("gate"),
                        ip,
                        code_hash,
                        int(code_len),
                        1 if success else 0,
                        platform_id,
                        (error or "")[:500] or None,
                        now_iso(),
                    ),
                )
            finally:
                con.close()
        except Exception:
            log.exception("failed to write gate attempt")

    # ------------------------------------------------------------------
    # admin read-only queries
    # ------------------------------------------------------------------
    def admin_stats(self) -> dict:
        con = self.connect()
        try:
            def one(sql: str, params=()):
                row = con.execute(sql, params).fetchone()
                return int(row[0] or 0) if row else 0

            return {
                "users": one("SELECT COUNT(*) FROM users"),
                "active_users": one("SELECT COUNT(*) FROM users WHERE status='active'"),
                "cases": one("SELECT COUNT(*) FROM cases"),
                "open_cases": one("SELECT COUNT(*) FROM cases WHERE status='open'"),
                "messages": one("SELECT COUNT(*) FROM messages"),
                "tool_calls": one("SELECT COUNT(*) FROM tool_calls"),
                "turns": one("SELECT COUNT(*) FROM turns"),
                "queued_turns": one("SELECT COUNT(*) FROM turns WHERE status IN ('queued','running')"),
                "usage_rows": one("SELECT COUNT(*) FROM llm_usage"),
                "spent_nano_usd": one("SELECT COALESCE(SUM(cost_nano_usd),0) FROM llm_usage"),
                "audit_events": one("SELECT COUNT(*) FROM audit_events"),
                "gate_attempts": one("SELECT COUNT(*) FROM gate_attempts"),
            }
        finally:
            con.close()

    def admin_users(self, q: str = "", limit: int = 100, offset: int = 0) -> tuple[list[dict], int]:
        q = (q or "").strip()
        like = f"%{q}%"
        where = "WHERE id LIKE ? OR nickname LIKE ? OR email LIKE ?" if q else ""
        params = [like, like, like] if q else []
        con = self.connect()
        try:
            total = con.execute(f"SELECT COUNT(*) FROM users {where}", params).fetchone()[0]
            rows = con.execute(
                f"SELECT * FROM users {where} ORDER BY created_at DESC LIMIT ? OFFSET ?",
                (*params, int(limit), int(offset)),
            ).fetchall()
            return [dict(r) for r in rows], int(total or 0)
        finally:
            con.close()

    def admin_user(
        self,
        uid: str,
        case_limit: int = 50,
        case_offset: int = 0,
        page_limit: int = 50,
        page_offset: int = 0,
    ) -> dict | None:
        user = self.get_user(uid)
        if user is None:
            return None
        con = self.connect()
        try:
            quota = self.get_quota(uid)
            case_total = con.execute(
                "SELECT COUNT(*) FROM cases WHERE user_id=?", (str(uid),)
            ).fetchone()[0]
            cases = [dict(r) for r in con.execute(
                "SELECT * FROM cases WHERE user_id=? ORDER BY created_at DESC LIMIT ? OFFSET ?",
                (str(uid), int(case_limit), int(case_offset)),
            ).fetchall()]
            page_total = con.execute(
                "SELECT COUNT(*) FROM personal_pages WHERE user_id=?", (str(uid),)
            ).fetchone()[0]
            pages = [dict(r) for r in con.execute(
                "SELECT * FROM personal_pages WHERE user_id=? ORDER BY is_flag DESC, sort_order, created_at "
                "LIMIT ? OFFSET ?",
                (str(uid), int(page_limit), int(page_offset)),
            ).fetchall()]
            usage = con.execute(
                "SELECT COALESCE(SUM(cost_nano_usd),0) AS cost, COALESCE(SUM(input_tokens),0) AS inp, "
                "COALESCE(SUM(cache_read_tokens),0) AS cr, COALESCE(SUM(output_tokens),0) AS out "
                "FROM llm_usage WHERE user_id=?",
                (str(uid),),
            ).fetchone()
            counts = {
                "messages": con.execute("SELECT COUNT(*) FROM messages WHERE user_id=?", (str(uid),)).fetchone()[0],
                "tool_calls": con.execute("SELECT COUNT(*) FROM tool_calls WHERE user_id=?", (str(uid),)).fetchone()[0],
                "llm_usage": con.execute("SELECT COUNT(*) FROM llm_usage WHERE user_id=?", (str(uid),)).fetchone()[0],
            }
        finally:
            con.close()
        return {
            "user": user,
            "quota": quota,
            "cases": cases,
            "pages": pages,
            "usage": dict(usage) if usage else {},
            "counts": counts,
            "case_total": int(case_total or 0),
            "page_total": int(page_total or 0),
            "agent_md": self.read_agent_md(uid),
        }

    def admin_cases(self, q: str = "", status: str = "", limit: int = 100, offset: int = 0) -> tuple[list[dict], int]:
        q = (q or "").strip()
        like = f"%{q}%"
        clauses = []
        params: list = []
        if q:
            clauses.append("(c.id LIKE ? OR c.user_id LIKE ? OR u.nickname LIKE ?)")
            params.extend([like, like, like])
        if status in ("open", "closed"):
            clauses.append("c.status=?")
            params.append(status)
        where = ("WHERE " + " AND ".join(clauses)) if clauses else ""
        con = self.connect()
        try:
            total = con.execute(
                f"SELECT COUNT(*) FROM cases c LEFT JOIN users u ON u.id=c.user_id {where}", params
            ).fetchone()[0]
            rows = con.execute(
                "SELECT c.*, u.nickname, "
                "COALESCE(a.tokens_in, 0) AS tokens_in, "
                "COALESCE(a.tokens_out, 0) AS tokens_out, "
                "COALESCE(a.cost_nano_usd, 0) AS cost_nano_usd, "
                "COALESCE(a.calls, 0) AS llm_calls "
                "FROM cases c LEFT JOIN users u ON u.id=c.user_id "
                "LEFT JOIN ("
                "  SELECT case_id, SUM(input_tokens) AS tokens_in, SUM(output_tokens) AS tokens_out, "
                "         SUM(cost_nano_usd) AS cost_nano_usd, COUNT(*) AS calls "
                "  FROM llm_usage GROUP BY case_id"
                ") a ON a.case_id=c.id "
                f"{where} ORDER BY c.created_at DESC LIMIT ? OFFSET ?",
                (*params, int(limit), int(offset)),
            ).fetchall()
            return [dict(r) for r in rows], int(total or 0)
        finally:
            con.close()

    def admin_case(
        self,
        case_id: str,
        msg_limit: int = 200,
        msg_offset: int = 0,
        tool_limit: int = 100,
        tool_offset: int = 0,
    ) -> dict | None:
        case = self.get_case_by_id(case_id)
        if case is None:
            return None
        user = self.get_user(case["user_id"])
        con = self.connect()
        try:
            msg_total = con.execute(
                "SELECT COUNT(*) FROM messages WHERE case_id=?", (str(case_id),)
            ).fetchone()[0]
            messages = [dict(r) for r in con.execute(
                "SELECT * FROM messages WHERE case_id=? ORDER BY created_at ASC, rowid ASC LIMIT ? OFFSET ?",
                (str(case_id), int(msg_limit), int(msg_offset)),
            ).fetchall()]
            tool_total = con.execute(
                "SELECT COUNT(*) FROM tool_calls WHERE case_id=?", (str(case_id),)
            ).fetchone()[0]
            tool_calls = [dict(r) for r in con.execute(
                "SELECT * FROM tool_calls WHERE case_id=? ORDER BY created_at ASC LIMIT ? OFFSET ?",
                (str(case_id), int(tool_limit), int(tool_offset)),
            ).fetchall()]
            turns = [dict(r) for r in con.execute(
                "SELECT * FROM turns WHERE case_id=? ORDER BY created_at ASC", (str(case_id),)
            ).fetchall()]
            usage = [dict(r) for r in con.execute(
                "SELECT * FROM llm_usage WHERE case_id=? ORDER BY created_at ASC", (str(case_id),)
            ).fetchall()]
        finally:
            con.close()
        # 每轮 token 情况：按 turn_id 聚合，便于在时间线上标注「这一轮花了多少」
        usage_by_turn: dict[str, dict] = {}
        for u in usage:
            tid = str(u.get("turn_id") or "")
            slot = usage_by_turn.setdefault(
                tid, {"input": 0, "cache_read": 0, "output": 0, "cost": 0, "calls": 0}
            )
            slot["input"] += int(u.get("input_tokens") or 0)
            slot["cache_read"] += int(u.get("cache_read_tokens") or 0)
            slot["output"] += int(u.get("output_tokens") or 0)
            slot["cost"] += int(u.get("cost_nano_usd") or 0)
            slot["calls"] += 1

        totals = {
            "input": sum(v["input"] for v in usage_by_turn.values()),
            "cache_read": sum(v["cache_read"] for v in usage_by_turn.values()),
            "output": sum(v["output"] for v in usage_by_turn.values()),
            "cost": sum(v["cost"] for v in usage_by_turn.values()),
            "calls": len(usage),
            "turns": len(turns),
        }
        totals["total"] = totals["input"] + totals["output"]

        timeline = []
        for m in messages:
            meta = {}
            raw_meta = m.get("meta_json") or ""
            if raw_meta:
                try:
                    meta = json.loads(raw_meta)
                except (ValueError, TypeError):
                    meta = {}
            turn_id = str(meta.get("turn_id") or "")
            timeline.append(
                {
                    "kind": "message",
                    "who": m.get("role") or "",
                    "at": m.get("created_at") or "",
                    "body": m.get("content") or "",
                    "reasoning": m.get("reasoning") or "",
                    "is_error": False,
                    "turn_id": turn_id,
                    # 只在这一轮的最终回复上标注 token，避免同一轮多条消息重复显示
                    "tokens": usage_by_turn.get(turn_id)
                    if str(meta.get("reason") or "") not in ("radio", "quota", "llm_error")
                    else None,
                }
            )
        for t in tool_calls:
            timeline.append(
                {
                    "kind": "tool",
                    "who": t.get("tool") or "",
                    "at": t.get("created_at") or "",
                    "args": t.get("args_json") or "",
                    "result": t.get("result_json") or "",
                    "reasoning": t.get("reasoning") or "",
                    "is_error": bool(t.get("is_error")),
                }
            )
        # 消息和工具调用混在一起按时间排，才能看出「用户说 → 模型想 → 调工具 → 回复」的完整过程
        timeline.sort(key=lambda row: row["at"])

        return {
            "case": case,
            "timeline": timeline,
            "msg_total": int(msg_total or 0),
            "tool_total": int(tool_total or 0),
            "user": user,
            "messages": messages,
            "tool_calls": tool_calls,
            "turns": turns,
            "usage": usage,
            "usage_by_turn": usage_by_turn,
            "totals": totals,
            "current_agent_md": self.read_agent_md(case["user_id"]),
        }

    def admin_messages(self, q: str = "", case_id: str = "", user_id: str = "", limit: int = 100, offset: int = 0) -> tuple[list[dict], int]:
        clauses = []
        params: list = []
        if q:
            clauses.append("content LIKE ?")
            params.append(f"%{q}%")
        if case_id:
            clauses.append("case_id=?")
            params.append(case_id)
        if user_id:
            clauses.append("user_id=?")
            params.append(user_id)
        where = ("WHERE " + " AND ".join(clauses)) if clauses else ""
        con = self.connect()
        try:
            total = con.execute(f"SELECT COUNT(*) FROM messages {where}", params).fetchone()[0]
            rows = con.execute(
                f"SELECT * FROM messages {where} ORDER BY created_at DESC, rowid DESC LIMIT ? OFFSET ?",
                (*params, int(limit), int(offset)),
            ).fetchall()
            return [dict(r) for r in rows], int(total or 0)
        finally:
            con.close()

    def admin_tool_calls(self, q: str = "", tool: str = "", user_id: str = "", case_id: str = "", limit: int = 100, offset: int = 0) -> tuple[list[dict], int]:
        clauses = []
        params: list = []
        if q:
            clauses.append("(args_json LIKE ? OR result_json LIKE ?)")
            params.extend([f"%{q}%", f"%{q}%"])
        if tool:
            clauses.append("tool=?")
            params.append(tool)
        if user_id:
            clauses.append("user_id=?")
            params.append(user_id)
        if case_id:
            clauses.append("case_id=?")
            params.append(case_id)
        where = ("WHERE " + " AND ".join(clauses)) if clauses else ""
        con = self.connect()
        try:
            total = con.execute(f"SELECT COUNT(*) FROM tool_calls {where}", params).fetchone()[0]
            rows = con.execute(
                f"SELECT * FROM tool_calls {where} ORDER BY created_at DESC LIMIT ? OFFSET ?",
                (*params, int(limit), int(offset)),
            ).fetchall()
            return [dict(r) for r in rows], int(total or 0)
        finally:
            con.close()

    def admin_usage(self, user_id: str = "", case_id: str = "", limit: int = 100, offset: int = 0) -> tuple[list[dict], int, dict]:
        clauses = []
        params: list = []
        if user_id:
            clauses.append("user_id=?")
            params.append(user_id)
        if case_id:
            clauses.append("case_id=?")
            params.append(case_id)
        where = ("WHERE " + " AND ".join(clauses)) if clauses else ""
        con = self.connect()
        try:
            total = con.execute(f"SELECT COUNT(*) FROM llm_usage {where}", params).fetchone()[0]
            totals = con.execute(
                f"SELECT COALESCE(SUM(cost_nano_usd),0) AS cost, COALESCE(SUM(input_tokens),0) AS inp, "
                f"COALESCE(SUM(cache_read_tokens),0) AS cr, COALESCE(SUM(cache_write_tokens),0) AS cw, "
                f"COALESCE(SUM(output_tokens),0) AS out FROM llm_usage {where}",
                params,
            ).fetchone()
            rows = con.execute(
                f"SELECT * FROM llm_usage {where} ORDER BY created_at DESC LIMIT ? OFFSET ?",
                (*params, int(limit), int(offset)),
            ).fetchall()
            return [dict(r) for r in rows], int(total or 0), dict(totals) if totals else {}
        finally:
            con.close()

    def admin_turns(self, status: str = "", limit: int = 100, offset: int = 0) -> tuple[list[dict], int]:
        params: list = []
        where = ""
        if status in ("queued", "running", "done", "failed"):
            where = "WHERE status=?"
            params.append(status)
        con = self.connect()
        try:
            total = con.execute(f"SELECT COUNT(*) FROM turns {where}", params).fetchone()[0]
            rows = con.execute(
                f"SELECT * FROM turns {where} ORDER BY created_at DESC LIMIT ? OFFSET ?",
                (*params, int(limit), int(offset)),
            ).fetchall()
            return [dict(r) for r in rows], int(total or 0)
        finally:
            con.close()

    def admin_audit(self, event_type: str = "", user_id: str = "", limit: int = 100, offset: int = 0) -> tuple[list[dict], int]:
        clauses = []
        params: list = []
        if event_type:
            clauses.append("event_type=?")
            params.append(event_type)
        if user_id:
            clauses.append("user_id=?")
            params.append(user_id)
        where = ("WHERE " + " AND ".join(clauses)) if clauses else ""
        con = self.connect()
        try:
            total = con.execute(f"SELECT COUNT(*) FROM audit_events {where}", params).fetchone()[0]
            rows = con.execute(
                f"SELECT * FROM audit_events {where} ORDER BY created_at DESC LIMIT ? OFFSET ?",
                (*params, int(limit), int(offset)),
            ).fetchall()
            return [dict(r) for r in rows], int(total or 0)
        finally:
            con.close()

    def admin_gate(self, limit: int = 100, offset: int = 0) -> tuple[list[dict], int]:
        con = self.connect()
        try:
            total = con.execute("SELECT COUNT(*) FROM gate_attempts").fetchone()[0]
            rows = con.execute(
                "SELECT * FROM gate_attempts ORDER BY created_at DESC LIMIT ? OFFSET ?",
                (int(limit), int(offset)),
            ).fetchall()
            return [dict(r) for r in rows], int(total or 0)
        finally:
            con.close()
