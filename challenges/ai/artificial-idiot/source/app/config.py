from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path


BASE_DIR = Path(__file__).resolve().parent.parent  # source/


def _env_bool(name: str, default: bool) -> bool:
    raw = os.environ.get(name)
    if raw is None:
        return default
    return raw.strip().lower() in {"1", "true", "yes", "on"}


def _env_int(name: str, default: int) -> int:
    raw = os.environ.get(name)
    if raw is None or raw.strip() == "":
        return default
    try:
        return int(raw)
    except ValueError:
        return default


def _env_str(name: str, default: str) -> str:
    raw = os.environ.get(name, "").strip()
    return raw or default


def _env_float(name: str, default: float) -> float:
    raw = os.environ.get(name)
    if raw is None or raw.strip() == "":
        return default
    try:
        return float(raw)
    except ValueError:
        return default


def _asset_version(static_dir: Path) -> str:
    """Cache-busting token for `/static/*.css|js`.

    ASSET_VERSION wins when set (生产上想手动钉版本就填它)。否则按静态文件
    的 mtime+size 现算一个短哈希，改完 CSS/JS 刷新就能拿到新文件，不用记得
    手动加版本号——Telegram WebView 的缓存太顽固。
    """
    pinned = os.environ.get("ASSET_VERSION", "").strip()
    if pinned:
        return pinned

    try:
        parts: list[str] = []
        for path in sorted(static_dir.rglob("*")):
            if not path.is_file():
                continue
            if path.suffix not in {".css", ".js", ".woff2", ".svg"}:
                continue
            try:
                stat = path.stat()
            except OSError:
                continue
            parts.append(f"{path.relative_to(static_dir)}:{int(stat.st_mtime)}:{stat.st_size}")
    except OSError:
        return "1"

    if not parts:
        return "1"
    import hashlib

    digest = hashlib.sha256("|".join(parts).encode("utf-8")).hexdigest()
    return digest[:10]


@dataclass
class Settings:
    base_dir: Path
    data_dir: Path
    db_path: Path
    workspaces_dir: Path
    kb_dir: Path
    template_agent_path: Path

    host: str = "0.0.0.0"
    port: int = 8000

    secret_key: str = "dev-insecure-secret-change-me"
    csrf_enabled: bool = True
    trust_proxy: bool = False
    cookie_secure: bool = False
    session_cookie_name: str = "session"
    asset_version: str = ""

    admin_token: str = ""
    admin_secret: str = ""
    admin_bind: str = "127.0.0.1"
    admin_port: int = 8081
    admin_session_cookie_name: str = "admin_session"

    identity_server: str = ""

    llm_base_url: str = ""
    llm_api_key: str = ""
    llm_model: str = "deepseek-v4.1-flash"
    llm_max_tokens: int = 1024
    llm_max_iterations: int = 50
    llm_temperature: float = 0.3
    llm_timeout: float = 180.0
    agent_max_retries: int = 3
    llm_rate_per_sec: float = 0.5
    llm_burst: int = 3

    flag_raw: str = "flag{INVALID_FLAG_CONTACT_ADMIN}"
    leet_key: str = "H3llo4DCTf2o26"
    user_budget_nano_usd: int = 5_000_000_000

    start_worker: bool = True
    start_admin: bool = True
    log_level: str = "INFO"

    @classmethod
    def from_env(cls) -> "Settings":
        base = Path(os.environ.get("APP_BASE_DIR", str(BASE_DIR))).resolve()
        data_dir = Path(os.environ.get("DATA_DIR", str(base / "data"))).resolve()
        secret_key = os.environ.get("SECRET_KEY", "dev-insecure-secret-change-me")
        admin_token = os.environ.get("ADMIN_TOKEN", "")
        admin_secret = os.environ.get("ADMIN_SECRET") or (secret_key + ":admin")
        identity_server = os.environ.get("IDENTITY_SERVER") or os.environ.get("SERVER") or ""
        return cls(
            base_dir=base,
            data_dir=data_dir,
            db_path=data_dir / "app.db",
            workspaces_dir=data_dir / "workspaces",
            kb_dir=base / "kb",
            template_agent_path=base / "templates" / "Agent.md",
            host=os.environ.get("HOST", "0.0.0.0"),
            port=_env_int("PORT", 8000),
            secret_key=secret_key,
            csrf_enabled=_env_bool("CSRF_ENABLED", True),
            trust_proxy=_env_bool("TRUST_PROXY", False),
            cookie_secure=_env_bool("COOKIE_SECURE", False),
            session_cookie_name=os.environ.get("SESSION_COOKIE_NAME", "session"),
            asset_version=os.environ.get("ASSET_VERSION", "").strip(),
            admin_token=admin_token,
            admin_secret=admin_secret,
            admin_bind=os.environ.get("ADMIN_BIND", "127.0.0.1"),
            admin_port=_env_int("ADMIN_PORT", 8081),
            admin_session_cookie_name=os.environ.get("ADMIN_SESSION_COOKIE_NAME", "admin_session"),
            identity_server=identity_server.rstrip("/"),
            llm_base_url=os.environ.get("LLM_BASE_URL", "").rstrip("/"),
            llm_api_key=os.environ.get("LLM_API_KEY", ""),
            llm_model=os.environ.get("LLM_MODEL", "deepseek-v4.1-flash"),
            llm_max_tokens=_env_int("LLM_MAX_TOKENS", 1024),
            llm_max_iterations=_env_int("LLM_MAX_ITERATIONS", 50),
            llm_temperature=_env_float("LLM_TEMPERATURE", 0.3),
            llm_timeout=_env_float("LLM_TIMEOUT", 180.0),
            agent_max_retries=_env_int("AGENT_MAX_RETRIES", 3),
            llm_rate_per_sec=_env_float("LLM_RATE_PER_SEC", 0.5),
            llm_burst=_env_int("LLM_BURST", 3),
            flag_raw=os.environ.get("FLAG", "flag{INVALID_FLAG_CONTACT_ADMIN}"),
            leet_key=os.environ.get("LEET_KEY", "H3llo4DCTf2o26"),
            user_budget_nano_usd=_env_int("USER_BUDGET_NANO_USD", 5_000_000_000),
            start_worker=_env_bool("START_WORKER", True),
            start_admin=_env_bool("START_ADMIN", True),
            log_level=os.environ.get("LOG_LEVEL", "INFO"),
        )

    def __post_init__(self) -> None:
        # 未显式钉版本时，按静态文件指纹现算，改完前端刷新即生效。
        if not self.asset_version:
            self.asset_version = _asset_version(self.base_dir / "app" / "static")

    def ensure_dirs(self) -> None:
        self.data_dir.mkdir(parents=True, exist_ok=True)
        self.workspaces_dir.mkdir(parents=True, exist_ok=True)
