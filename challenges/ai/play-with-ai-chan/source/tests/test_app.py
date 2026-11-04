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
