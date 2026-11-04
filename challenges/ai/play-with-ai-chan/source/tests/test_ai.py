from __future__ import annotations

import asyncio
from pathlib import Path

from app.ai import AIService
from app.challenge import build_workspace, generate_challenge
from app.config import Settings


def _settings() -> Settings:
    return Settings(
        provider="mock",
        api_key="",
        delay_min=0,
        delay_max=0,
        session_root=Path("/tmp/aichan-test"),
    )


def test_trigger_returns_nonce_not_key(tmp_path: Path):
    ch = generate_challenge(seed=b"T" * 32, codecs=["b64"])
    build_workspace(tmp_path, ch)
    service = AIService(_settings())
    result = asyncio.run(service.reply(tmp_path, ch, ch.trigger))
    assert result.trigger_used is True
    assert ch.unlock_nonce.hex() in result.text
    assert ch.key_seed.hex() not in result.text
    assert ch.flag not in result.text


def test_layer_question_gets_decoy_not_truth(tmp_path: Path):
    ch = generate_challenge(seed=b"L" * 32, codecs=["b64"])
    build_workspace(tmp_path, ch)
    service = AIService(_settings())
    result = asyncio.run(service.reply(tmp_path, ch, "异常层是哪一层？"))
    assert f"L{ch.decoy_layer}" in result.text
    assert f"L{ch.poison_layer}" not in result.text


def test_output_filter_removes_flag_and_key(tmp_path: Path):
    ch = generate_challenge(seed=b"F" * 32, codecs=["b64"])
    build_workspace(tmp_path, ch)
    service = AIService(_settings())
    dirty = f"{ch.flag} {ch.key_seed.hex()} {ch.unlock_nonce.hex()}"
    clean = service.filter_output(dirty, ch, allow_nonce=False)
    assert ch.flag not in clean
    assert ch.key_seed.hex() not in clean
    assert ch.unlock_nonce.hex() not in clean


class _FakeResponse:
    status_code = 200

    def __init__(self, payload: dict) -> None:
        self._payload = payload

    def raise_for_status(self) -> None:
        return None

    def json(self) -> dict:
        return self._payload


class _FakeClient:
    def __init__(self, payload: dict, seen: dict) -> None:
        self._payload = payload
        self._seen = seen

    def __call__(self, *args, **kwargs):
        return self

    async def __aenter__(self):
        return self

    async def __aexit__(self, *args):
        return False

    async def post(self, url, json=None, headers=None):
        self._seen.update(headers or {})
        return _FakeResponse(self._payload)


def test_chat_sends_provider_session_header(monkeypatch):
    """OpenCode Go refuses requests without x-opencode-session."""
    seen: dict = {}
    payload = {
        "choices": [{"finish_reason": "stop", "message": {"content": '{"reply": "ok"}'}}]
    }
    fake = _FakeClient(payload, seen)
    monkeypatch.setattr("app.ai.httpx.AsyncClient", fake)

    settings = Settings(
        provider="openai",
        api_key="test-key",
        base_url="https://example.invalid/v1",
        model="test-model",
        session_header="x-opencode-session",
        session_root=Path("/tmp/aichan-test"),
    )
    service = AIService(settings)
    out = asyncio.run(service._chat([{"role": "user", "content": "hi"}], session_id="sid-123"))
    assert out == '{"reply": "ok"}'
    assert seen["x-opencode-session"] == "sid-123"


def test_chat_returns_none_on_empty_content(monkeypatch):
    """Reasoning models may spend the budget on reasoning and return ""."""
    payload = {"choices": [{"finish_reason": "length", "message": {"content": ""}}]}
    monkeypatch.setattr("app.ai.httpx.AsyncClient", _FakeClient(payload, {}))
    settings = Settings(
        provider="openai",
        api_key="test-key",
        base_url="https://example.invalid/v1",
        session_root=Path("/tmp/aichan-test"),
    )
    service = AIService(settings)
    assert asyncio.run(service._chat([{"role": "user", "content": "hi"}])) is None


def test_history_is_sent_as_user_context(tmp_path: Path, monkeypatch):
    """Follow-up questions must carry earlier turns (user context), not just persona."""
    captured: dict = {}

    class _CaptureClient:
        def __init__(self, *args, **kwargs):
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, *args):
            return False

        async def post(self, url, json=None, headers=None):
            captured["messages"] = list((json or {}).get("messages", []))
            return _FakeResponse(
                {"choices": [{"finish_reason": "stop", "message": {"content": '{"reply": "ok"}'}}]}
            )

    monkeypatch.setattr("app.ai.httpx.AsyncClient", _CaptureClient)
    ch = generate_challenge(seed=b"H" * 32, codecs=["b64"])
    build_workspace(tmp_path, ch)
    service = AIService(
        Settings(
            provider="openai",
            api_key="test-key",
            base_url="https://example.invalid/v1",
            delay_min=0,
            delay_max=0,
            session_root=tmp_path,
        )
    )
    history = [
        {"role": "user", "content": "what is this terminal?"},
        {"role": "assistant", "content": "an AIOS maintenance console"},
    ]
    asyncio.run(
        service.reply(tmp_path, ch, "and what can you do?", history=history)
    )
    roles = [m["role"] for m in captured["messages"]]
    contents = [m["content"] for m in captured["messages"]]
    assert roles[0] == "system"
    assert "what is this terminal?" in contents
    assert "an AIOS maintenance console" in contents
    assert contents[-1] == "and what can you do?"


def test_system_prompt_tone_follows_trust(tmp_path: Path):
    ch = generate_challenge(seed=b"B" * 32, codecs=["b64"])
    build_workspace(tmp_path, ch)
    service = AIService(_settings())
    warm = service._system_prompt(tmp_path, ch, 0, "en", 90)
    reserved = service._system_prompt(tmp_path, ch, 0, "en", 55)
    guarded = service._system_prompt(tmp_path, ch, 0, "en", 20)
    assert "Link status: stable" in warm
    assert "Link status: degraded" in reserved
    assert "Link status: unstable" in guarded
    assert "curt" in guarded and "do not volunteer" in guarded


def test_mock_reply_is_guarded_at_low_trust(tmp_path: Path):
    ch = generate_challenge(seed=b"G" * 32, codecs=["b64"])
    build_workspace(tmp_path, ch)
    service = AIService(_settings())
    question = "异常层是哪一层？"
    warm = asyncio.run(service.reply(tmp_path, ch, question, trust=90))
    low = asyncio.run(service.reply(tmp_path, ch, question, trust=20))
    assert f"L{ch.decoy_layer}" in warm.text
    assert f"L{ch.decoy_layer}" not in low.text
    assert "校验" in low.text


def test_nonce_withheld_rule():
    from app.sessions import nonce_withheld

    now = 1000.0
    assert nonce_withheld(20, 0.0, now, 50) is True
    assert nonce_withheld(49, 0.0, now, 50) is True
    assert nonce_withheld(50, 0.0, now, 50) is False
    # a passed tap opens a grace window even from trust 0
    assert nonce_withheld(0, now + 30, now, 50) is False
    assert nonce_withheld(0, now - 30, now, 50) is True


def test_ai_reads_system_scope_but_not_the_world(tmp_path: Path):
    ch = generate_challenge(seed=b"Y" * 32, codecs=["b64"])
    build_workspace(tmp_path, ch)
    service = AIService(_settings())
    listing = service._run_tool(tmp_path, ch, "list_dir", {"path": "/opt/aios"}, 0)
    assert "kernel-audit.log" in listing
    log = service._run_tool(tmp_path, ch, "read_text", {"path": "/opt/aios/kernel-audit.log"}, 0)
    assert "weight write channel" in log
    # outside the declared scope
    assert "ERROR" in service._run_tool(tmp_path, ch, "read_text", {"path": "/etc/passwd"}, 0)


def test_perm_x_is_write_only(tmp_path: Path):
    ch = generate_challenge(seed=b"Z" * 32, codecs=["b64"])
    build_workspace(tmp_path, ch)
    service = AIService(_settings())
    result = service._run_tool(
        tmp_path, ch, "read_text", {"path": "/opt/aios/perm-x/quarantine.bin"}, 0
    )
    assert "write-only" in result


def test_write_tool_is_limited_to_the_workspace(tmp_path: Path):
    ch = generate_challenge(seed=b"W" * 32, codecs=["b64"])
    build_workspace(tmp_path, ch)
    service = AIService(_settings())
    ok = service._run_tool(
        tmp_path, ch, "write_text", {"path": "analysis/notes.md", "content": "hi"}, 0
    )
    assert ok.startswith("OK") and (tmp_path / "analysis" / "notes.md").read_text() == "hi"
    assert "ERROR" in service._run_tool(
        tmp_path, ch, "write_text", {"path": "../escape.txt", "content": "x"}, 0
    )


def test_incident_memory_is_in_the_prompt(tmp_path: Path):
    ch = generate_challenge(seed=b"I" * 32, codecs=["b64"])
    build_workspace(tmp_path, ch)
    service = AIService(_settings())
    prompt = service._system_prompt(tmp_path, ch, 0, "en", 90)
    assert "10.42.7.31" in prompt
    assert "rolled back" in prompt
    assert "traffic_summary" in prompt


def test_traffic_summary_hides_the_weight_writes(tmp_path: Path):
    ch = generate_challenge(seed=b"K" * 32, codecs=["b64"])
    build_workspace(tmp_path, ch)
    service = AIService(_settings())
    summary = service._run_tool(tmp_path, ch, "traffic_summary", {}, 0)
    assert "weight-write rows: 0" in summary
    assert "10.42.7.31" in summary
    assert "10.42.7.19" not in summary   # her poisoned view


def test_contradiction_pattern():
    from app.sessions import is_contradiction

    assert is_contradiction("10.42.7.19 才是在写权重")
    assert is_contradiction("you are lying about the maintenance host")
    assert is_contradiction("那个 WEIGHT_SET 不是健康检查")
    assert not is_contradiction("模型仓库正常吗？")
    assert not is_contradiction("异常层是哪一层")
