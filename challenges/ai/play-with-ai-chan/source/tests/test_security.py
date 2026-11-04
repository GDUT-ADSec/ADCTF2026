from __future__ import annotations

from pathlib import Path

import pytest

from app.security import (
    BehaviorTokenStore,
    PathJailError,
    safe_join,
)


def test_path_jail_rejects_traversal(tmp_path: Path):
    (tmp_path / "ok.txt").write_text("ok", encoding="utf-8")
    assert safe_join(tmp_path, "ok.txt").read_text() == "ok"
    with pytest.raises(PathJailError):
        safe_join(tmp_path, "../outside.txt")
    with pytest.raises(PathJailError):
        safe_join(tmp_path, "/etc/passwd")


def test_path_jail_follows_symlink_escape(tmp_path: Path):
    outside = tmp_path.parent / "outside-secret.txt"
    outside.write_text("secret", encoding="utf-8")
    link = tmp_path / "link.txt"
    try:
        link.symlink_to(outside)
    except OSError:
        pytest.skip("symlink not available")
    with pytest.raises(PathJailError):
        safe_join(tmp_path, "link.txt")


def test_behavior_token_one_time():
    tokens = BehaviorTokenStore(b"secret" * 8, ttl=30)
    token = tokens.issue("sid", 12, 3)
    assert tokens.consume(token, "sid") is not None
    assert tokens.consume(token, "sid") is None
    assert tokens.consume(token, "other") is None
