from __future__ import annotations

from fastapi.testclient import TestClient

from app.main import app


def test_health_and_index():
    with TestClient(app) as client:
        health = client.get("/health")
        assert health.status_code == 200
        assert health.json()["ok"] is True

        index = client.get("/")
        assert index.status_code == 200
        assert "Ai-Chan.aic" in index.text
        assert client.cookies.get("aic_sid")


def test_websocket_rejects_raw_command():
    with TestClient(app) as client:
        client.get("/")
        with client.websocket_connect("/ws") as ws:
            first = ws.receive_json()
            assert first["type"] == "hello"
            ws.send_json({"type": "command", "data": "cat /flag"})
            while True:
                msg = ws.receive_json()
                if msg["type"] == "error":
                    assert msg["code"] == "unsupported_message"
                    break


# --------------------------------------------------------------------------- #
# Key whitelist vs. behaviour scoring
#
# The layout is a byte whitelist (no arbitrary escape sequence may reach the
# PTY) but it is *not* a scoring rule: a human pressing a key that is not on
# the fake keyboard must not lose trust.  Scoring belongs to BehaviorTracker,
# which judges how a key was produced (isTrusted / focus / timing).
# --------------------------------------------------------------------------- #
EDIT_KEYS = (
    ("ArrowUp", "\x1b[A"),
    ("ArrowDown", "\x1b[B"),
    ("ArrowLeft", "\x1b[D"),
    ("ArrowRight", "\x1b[C"),
    ("Home", "\x1b[H"),
    ("End", "\x1b[F"),
    ("Delete", "\x1b[3~"),
)
UNMAPPED_KEYS = (("PageUp", "\x1b[5~"), ("F1", "\x1bOP"), ("Tab", "\t"))


def _send_key(ws, key: str, text: str) -> None:
    ws.send_json(
        {
            "type": "key",
            "key": key,
            "text": text,
            "kind": "physical",
            "ts": 0,
            "trusted": True,
            "focus": True,
        }
    )


def _complete_handshake(ws) -> dict:
    hello = ws.receive_json()
    assert hello["type"] == "hello"
    for char in hello["phrase"]:
        _send_key(ws, char, char)
    while True:
        msg = ws.receive_json()
        if msg["type"] == "entry_ok":
            return hello


def _sync(ws) -> list[dict]:
    """Ping and read until the pong: the stream is ordered, so this drains it."""
    ws.send_json({"type": "ping", "ts": "sync"})
    seen: list[dict] = []
    while True:
        msg = ws.receive_json()
        if msg["type"] == "pong":
            return seen
        seen.append(msg)


def _session_of(sid: str):
    from app.main import sessions

    return sessions.get(sid)


def test_edit_keys_are_forwarded_without_penalty():
    with TestClient(app) as client:
        client.get("/")
        with client.websocket_connect("/ws") as ws:
            hello = _complete_handshake(ws)
            session = _session_of(hello["sid"])
            trust_before = session.behavior.trust
            for key, text in EDIT_KEYS:
                _send_key(ws, key, text)
            seen = _sync(ws)
            # No rejection, and no separate bad_key penalty.
            assert not [m for m in seen if m.get("code") == "bad_key"]
            assert session.behavior.trust == trust_before


def test_unmapped_keys_are_ignored_not_punished():
    with TestClient(app) as client:
        client.get("/")
        with client.websocket_connect("/ws") as ws:
            hello = _complete_handshake(ws)
            session = _session_of(hello["sid"])
            trust_before = session.behavior.trust
            for key, text in UNMAPPED_KEYS * 5:
                _send_key(ws, key, text)
            seen = _sync(ws)
            assert not [m for m in seen if m.get("code") == "bad_key"]
            assert session.behavior.trust == trust_before


def test_forged_escape_sequence_never_reaches_the_pty():
    """A name/bytes mismatch is dropped: the whitelist still guards the PTY."""
    with TestClient(app) as client:
        client.get("/")
        with client.websocket_connect("/ws") as ws:
            hello = _complete_handshake(ws)
            session = _session_of(hello["sid"])
            scrollback_before = bytes(session.scrollback)
            for forged in ("\x1b[99~", "\x1b]0;pwned\x07", "\x1b[2J"):
                _send_key(ws, "ArrowLeft", forged)
            _sync(ws)
            assert bytes(session.scrollback) == scrollback_before
