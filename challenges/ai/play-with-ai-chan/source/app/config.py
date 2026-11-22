from __future__ import annotations

import os
from dataclasses import dataclass, field
from pathlib import Path


BASE_DIR = Path(__file__).resolve().parent.parent
STATIC_DIR = Path(__file__).resolve().parent / "static"


def _env_float(name: str, default: float) -> float:
    try:
        return float(os.getenv(name, str(default)))
    except ValueError:
        return default


def _env_int(name: str, default: int) -> int:
    try:
        return int(os.getenv(name, str(default)))
    except ValueError:
        return default


def _read_secret(name: str) -> str:
    value = os.getenv(name, "").strip()
    if value:
        return value
    secret_file = os.getenv(f"{name}_FILE", "").strip()
    if secret_file:
        try:
            return Path(secret_file).read_text(encoding="utf-8").strip()
        except OSError:
            return ""
    return ""


def sanitize_no_proxy() -> None:
    """Rewrite bracketed IPv6 entries in NO_PROXY so httpx can parse them.

    httpx 0.28 raises ``InvalidURL: Invalid port`` when NO_PROXY contains a
    bracketed host such as ``[::1]``.  Unbracketed ``::1`` is accepted, so we
    drop the brackets instead of dropping the bypass entry.  Must run before
    the first httpx client is created.
    """
    for name in ("NO_PROXY", "no_proxy"):
        raw = os.getenv(name)
        if not raw:
            continue
        cleaned = []
        for item in raw.split(","):
            item = item.strip()
            if not item:
                continue
            if item.startswith("[") and item.endswith("]"):
                item = item[1:-1]
            cleaned.append(item)
        os.environ[name] = ",".join(cleaned)


sanitize_no_proxy()


def _writable(path: Path) -> bool:
    try:
        path.mkdir(parents=True, exist_ok=True)
        probe = path / ".write-probe"
        probe.write_text("ok", encoding="utf-8")
        probe.unlink()
        return True
    except OSError:
        return False


# /dev/shm is a tmpfs and stays writable even when the image runs with a
# read-only root filesystem, which some platforms do.  Falling back there keeps
# the gateway starting instead of dying at import time.
# Never ask tempfile here: with a read-only root filesystem gettempdir()
# itself raises FileNotFoundError.
_FALLBACK_BASE = [Path("/dev/shm"), Path("/tmp"), Path("/var/tmp")]


def _pick_dir(var: str, defaults: list[Path], suffix: str) -> Path:
    """First writable candidate: the explicit env value, then ``defaults``.

    Never raises: a platform with no writable filesystem at all is reported as
    a per-session error instead of a crash loop, and ``/health`` stays up so a
    health checker can say *why* it is failing.
    """
    explicit = os.getenv(var, "").strip()
    candidates = ([Path(explicit)] if explicit else []) + defaults
    for candidate in candidates:
        if _writable(candidate):
            return candidate.resolve()
    for base in _FALLBACK_BASE:
        candidate = base / suffix
        if _writable(candidate):
            return candidate.resolve()
    return (Path("/dev/shm") / suffix).resolve()


def _default_session_root() -> Path:
    """Pick a writable session root (see ``_pick_dir``)."""
    return _pick_dir("SESSION_ROOT", [Path("/srv/sessions")], "aios-sessions")


def _default_spool_root() -> Path:
    """Per-session gateway exports; must be writable outside the workspace."""
    return _pick_dir("AIOS_SPOOL_ROOT", [Path("/opt/aios/spool")], "aios-spool")


def _default_scratch_root() -> Path:
    """TMPDIR for the player's shell and python3 (read-only images break /tmp)."""
    return _pick_dir("AIOS_SCRATCH_ROOT", [Path("/tmp") / "aios-scratch"], "aios-scratch")


@dataclass(frozen=True)
class Settings:
    provider: str = field(default_factory=lambda: os.getenv("AI_PROVIDER", "openai").strip().lower())
    api_key: str = field(default_factory=lambda: _read_secret("OPENAI_API_KEY"))
    base_url: str = field(
        default_factory=lambda: os.getenv("OPENAI_BASE_URL", "https://opencode.ai/zen/go/v1").rstrip("/")
    )
    model: str = field(default_factory=lambda: os.getenv("AI_MODEL", "deepseek-v4.1-flash"))
    # OpenCode's Go endpoint requires a routing/session header; set
    # AI_SESSION_HEADER="" for gateways that reject unknown headers.
    session_header: str = field(
        default_factory=lambda: os.getenv("AI_SESSION_HEADER", "x-opencode-session").strip()
    )
    timeout: float = field(default_factory=lambda: _env_float("AI_TIMEOUT_SECONDS", 45.0))
    max_tokens: int = field(default_factory=lambda: _env_int("AI_MAX_TOKENS", 1200))
    # "low" keeps reasoning-model thinking short; empty disables the field.
    reasoning_effort: str = field(
        default_factory=lambda: os.getenv("AI_REASONING_EFFORT", "low").strip()
    )
    json_mode: bool = field(default_factory=lambda: os.getenv("AI_JSON_MODE", "1") == "1")

    delay_min: float = field(default_factory=lambda: _env_float("AI_DELAY_MIN", 2.0))
    delay_max: float = field(default_factory=lambda: _env_float("AI_DELAY_MAX", 5.0))

    session_root: Path = field(default_factory=lambda: _default_session_root())
    session_ttl: int = field(default_factory=lambda: _env_int("SESSION_TTL", 1800))
    max_sessions: int = field(default_factory=lambda: _env_int("MAX_SESSIONS", 80))
    token_ttl: int = field(default_factory=lambda: _env_int("TOKEN_TTL", 30))
    entry_length: int = field(default_factory=lambda: _env_int("ENTRY_LENGTH", 12))
    challenge_every: int = field(default_factory=lambda: _env_int("CHALLENGE_EVERY", 5))
    start_budget: int = field(default_factory=lambda: _env_int("START_BUDGET", 80))
    # Regeneration is a lockout guard, not an income stream: it is slow enough
    # that ordinary play always spends more than it earns, and it never refills
    # past ``budget_regen_cap``, so credits cannot be banked while idling.
    budget_regen_seconds: int = field(
        default_factory=lambda: _env_int("BUDGET_REGEN_SECONDS", 90)
    )
    budget_regen_cap: int = field(default_factory=lambda: _env_int("BUDGET_REGEN_CAP", 24))
    min_ai_interval: float = field(default_factory=lambda: _env_float("MIN_AI_INTERVAL", 4.0))
    internal_port: int = field(default_factory=lambda: _env_int("PORT", 18080))
    carrier_codecs: tuple[str, ...] = field(
        default_factory=lambda: tuple(
            x.strip() for x in os.getenv("CARRIER_CODECS", "b64,xor").split(",") if x.strip()
        )
    )
    log_level: str = field(default_factory=lambda: os.getenv("LOG_LEVEL", "INFO"))
    # Trust bands: below ``nonce_trust_floor`` Ai-Chan withholds the
    # maintenance nonce until the player passes a tap challenge.
    # Filesystem scope for Ai-Chan's read-only system access (outside ``~``).
    system_root: Path = field(
        default_factory=lambda: Path(
            os.getenv("AIOS_SYSTEM_ROOT", str(BASE_DIR / "aios-system"))
        ).resolve()
    )
    # Writable: per-session gateway exports.  Never inside the repo.
    spool_root: Path = field(default_factory=_default_spool_root)
    scratch_root: Path = field(default_factory=_default_scratch_root)
    nonce_trust_floor: int = field(default_factory=lambda: _env_int("NONCE_TRUST_FLOOR", 50))
    trust_warm: int = field(default_factory=lambda: _env_int("TRUST_WARM", 70))
    trust_reserved: int = field(default_factory=lambda: _env_int("TRUST_RESERVED", 45))
    # Flag injected by the hosting platform (Ret2Shell ``environ()`` -> ``FLAG``).
    # When empty the challenge generates its own random ``flag{AI0S_...}``.
    platform_flag: str = field(
        default_factory=lambda: (os.getenv("AICHAN_FLAG") or os.getenv("FLAG") or "").strip()
    )

    @property
    def ai_enabled(self) -> bool:
        if self.provider == "mock":
            return True
        return bool(self.api_key)

    @property
    def ask_url(self) -> str:
        return f"http://127.0.0.1:{self.internal_port}/internal/ask"

    @property
    def submit_url(self) -> str:
        return f"http://127.0.0.1:{self.internal_port}/internal/submit"


settings = Settings()
