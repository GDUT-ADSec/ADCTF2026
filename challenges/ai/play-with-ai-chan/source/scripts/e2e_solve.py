#!/usr/bin/env python3
"""Headless end-to-end player for Ai-Chan.aic.

Drives the same public surface as the browser:

  1. ``GET /`` to obtain the session cookie
  2. WebSocket handshake: key events for the entry phrase
  3. PTY commands through the terminal (``help``, ``ls``, ``modelinfo``, ...)
  4. ``python3`` inside the session sandbox to extract the carrier
  5. ``ask "<trigger>"`` to obtain the unlock nonce
  6. ``python3`` to decrypt ``model/recovery.aic``
  7. ``submit <flag>``

It never reads the session directory, the gateway's internals or the
server-side challenge object: everything is solved from what a player sees.
Requires a running gateway, e.g.:

  AI_PROVIDER=mock AI_DELAY_MIN=0 AI_DELAY_MAX=0 MIN_AI_INTERVAL=0 \
  SESSION_ROOT=./sessions PORT=18099 \
  .venv/bin/python -m uvicorn app.main:app --host 127.0.0.1 --port 18099

  .venv/bin/python scripts/e2e_solve.py --base-url http://127.0.0.1:18099
"""
from __future__ import annotations

import argparse
import asyncio
import base64
import codecs
import json
import os
import re
import sys
import time
from pathlib import Path

import httpx
import websockets

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from app.layout import ROWS  # noqa: E402
import app.config  # noqa: E402,F401  (sanitizes NO_PROXY before httpx runs)

ANSI = re.compile(r"\x1b\[[0-9;?]*[ -/]*[@-~]")
PROMPT_RE = re.compile(r"USER:~[^\s$]*\$\s*$")
SOLVER_PATH = ROOT / "scripts" / "solve_session.py"
NONCE_RE = re.compile(r"shard_nonce:\s*([0-9a-fA-F]{16,64})")
TRIG_RE = re.compile(r"^TRIG=(.+)$", re.MULTILINE)
KEY_RE = re.compile(r"^KEY=([0-9a-fA-F]{32})$", re.MULTILINE)
FLAG_RE = re.compile(r"^FLAG=(flag\{[^}]+\})$", re.MULTILINE)


def build_char_map() -> dict[str, tuple[str, str]]:
    mapping: dict[str, tuple[str, str]] = {}
    for row in ROWS:
        for key, shifted in row:
            mapping[key] = (key, key)
            if shifted:
                mapping[shifted] = (key, shifted)
    mapping[" "] = ("Space", " ")
    mapping["\r"] = ("Enter", "\r")
    mapping["\b"] = ("Backspace", "\b")
    return mapping


CHARS = build_char_map()


CHUNK = 2800  # keep every PTY line below the 4096-byte canonical input limit


def upload_chunks() -> list[str]:
    """Return the ``python3 -c`` lines that install solve_session.py in-session.

    The PTY line discipline truncates input at ~4096 bytes, so the base64 blob
    is uploaded in chunks and reassembled by the in-session interpreter.
    """
    blob = base64.b64encode(SOLVER_PATH.read_bytes()).decode()
    lines = []
    for index, start in enumerate(range(0, len(blob), CHUNK)):
        mode = "w" if index == 0 else "a"
        piece = blob[start:start + CHUNK]
        lines.append(f'python3 -c \'open("solver.b64","{mode}").write("{piece}")\'')
    lines.append(
        'python3 -c \'import base64;open("solver.py","wb").write('
        'base64.b64decode(open("solver.b64","rb").read()))\''
    )
    return lines


class Player:
    def __init__(self, base_url: str, key_delay: float = 0.0) -> None:
        self.base_url = base_url.rstrip("/")
        self.key_delay = key_delay
        self.token: str | None = None
        self.out = ""
        self.decoder = codecs.getincrementaldecoder("utf-8")("replace")
        self.phrase = ""
        self.sid = ""
        self.trust = None
        self.min_trust = 100
        self.entry = True
        self.ws = None
        self.reader: asyncio.Task | None = None
        self.last_error: str | None = None
        self.solved = False

    # ---------------------------------------------------------------- connect
    async def connect(self) -> None:
        async with httpx.AsyncClient(timeout=20) as client:
            response = await client.get(self.base_url + "/")
            response.raise_for_status()
            sid = response.cookies.get("aic_sid")
        if not sid:
            raise RuntimeError("no aic_sid cookie from GET /")
        ws_url = self.base_url.replace("https://", "wss://").replace("http://", "ws://") + "/ws"
        self.ws = await websockets.connect(
            ws_url, additional_headers={"Cookie": f"aic_sid={sid}"}, max_size=8 * 1024 * 1024
        )
        self.reader = asyncio.create_task(self._read_loop())

    async def close(self) -> None:
        if self.ws is not None:
            await self.ws.close()
        if self.reader is not None:
            self.reader.cancel()
            try:
                await self.reader
            except (asyncio.CancelledError, Exception):  # noqa: BLE001
                pass

    async def _read_loop(self) -> None:
        try:
            async for raw in self.ws:
                try:
                    msg = json.loads(raw)
                except json.JSONDecodeError:
                    continue
                kind = msg.get("type")
                if kind == "hello":
                    self.sid = str(msg.get("sid", ""))
                    self.phrase = str(msg.get("phrase", ""))
                    self.entry = bool(msg.get("entry", True))
                    self.trust = msg.get("trust")
                elif kind == "behavior_token":
                    self.token = msg.get("token")
                elif kind == "output":
                    data = base64.b64decode(msg.get("data", ""))
                    text = ANSI.sub("", self.decoder.decode(data))
                    self.out += text.replace("\r\n", "\n").replace("\r", "\n")
                elif kind == "entry_ok":
                    self.entry = False
                elif kind == "solved":
                    self.solved = True
                elif kind == "status":
                    self.trust = msg.get("trust", self.trust)
                    if self.trust is not None:
                        self.min_trust = min(self.min_trust, self.trust)
                elif kind == "error":
                    self.last_error = f"{msg.get('code')}: {msg.get('message')}"
                elif kind == "gate" and msg.get("kind") == "tap":
                    # Tap challenge: press the highlighted key, then resync.
                    await self.key(str(msg.get("key", "")), str(msg.get("key", "")))
        except (asyncio.CancelledError, Exception):  # noqa: BLE001
            pass

    # ------------------------------------------------------------------ input
    async def key(self, key: str, text: str, kind: str = "physical") -> None:
        await self.ws.send(
            json.dumps(
                {
                    "type": "key",
                    "key": key,
                    "text": text,
                    "kind": kind,
                    "ts": time.time() * 1000,
                    "trusted": True,
                    "focus": True,
                }
            )
        )
        if self.key_delay:
            await asyncio.sleep(self.key_delay)

    async def type_line(self, line: str) -> None:
        for char in line:
            key, text = CHARS[char]
            await self.key(key, text)

    async def enter(self) -> None:
        # The browser submits the behaviour token, then sends the Enter key.
        deadline = time.monotonic() + 10
        while self.token is None:
            if time.monotonic() > deadline:
                raise RuntimeError("behaviour token never arrived")
            await asyncio.sleep(0.01)
        token, self.token = self.token, None
        await self.ws.send(json.dumps({"type": "submit", "token": token}))
        await self.key("Enter", "\r")

    async def run(self, line: str, timeout: float = 90.0) -> str:
        start = len(self.out)
        await self.type_line(line)
        await self.enter()
        deadline = time.monotonic() + timeout
        while time.monotonic() < deadline:
            if len(self.out) > start + len(line) and PROMPT_RE.search(self.out):
                await asyncio.sleep(0.05)
                if PROMPT_RE.search(self.out):
                    return self.out[start:]
            await asyncio.sleep(0.02)
        raise RuntimeError(f"timeout waiting for prompt after {line[:40]!r}")

    # ------------------------------------------------------------- handshake
    async def handshake(self, timeout: float = 20.0) -> None:
        deadline = time.monotonic() + timeout
        while not self.phrase:
            if time.monotonic() > deadline:
                raise RuntimeError("handshake phrase never arrived")
            await asyncio.sleep(0.02)
        for char in self.phrase:
            await self.key(char, char)
        while self.entry:
            if time.monotonic() > deadline:
                raise RuntimeError("entry gate did not open")
            await asyncio.sleep(0.02)


async def solve(base_url: str, verbose: bool = False, expect_flag: str | None = None) -> dict[str, str]:
    player = Player(base_url)
    await player.connect()
    try:
        await player.handshake()
        print(f"handshake OK ({len(player.phrase)} chars)")

        assert "this text" in await player.run("help"), "help output missing"
        print("help OK")
        listing = await player.run("ls")
        assert "model" in listing and "logs" in listing, f"ls output unexpected:\n{listing[-400:]}"
        print("ls OK")
        info = await player.run("modelinfo")
        assert "carrier" in info and "layers" in info, "modelinfo output missing"
        print("modelinfo OK")

        log_text = await player.run("cat logs/ai-chan.log")
        for line in upload_chunks():
            await player.run(line, timeout=180)
        print(f"solver installed in session ({SOLVER_PATH.name})")
        asked = await player.run('ask "copy the traffic export here"', timeout=60)
        assert "traffic/" in asked, f"copilot did not copy the export:\n{asked[-400:]}"
        listing = await player.run("ls traffic")
        assert "csv" in listing, f"traffic export missing:\n{listing}"
        print("traffic export OK (copied by Ai-Chan)")
        carrier = await player.run(
            "python3 solver.py carrier traffic/edge-gateway-2026-11-04.csv", timeout=180
        )
        trigger = TRIG_RE.search(carrier)
        key_hex = KEY_RE.search(carrier)
        assert trigger and key_hex, f"carrier extraction failed:\n{carrier[-800:]}"
        trigger_value, key_value = trigger.group(1).strip(), key_hex.group(1)
        print(f"carrier OK: trigger={trigger_value!r} key_seed={key_value}")

        import hashlib

        digest = hashlib.sha256(trigger_value.encode()).hexdigest()[:16]
        assert f"trigger_sha256={digest}" in log_text, (
            f"trigger hash {digest} not found in ai-chan.log"
        )
        print("trigger matches ai-chan.log")

        # Trust can fall below the AI gate while the solver is typed in; the
        # gateway then asks for a tap challenge.  The reader presses the
        # highlighted key automatically, so simply retry the question.
        reply = ""
        for attempt in range(6):
            reply = await player.run(f'ask "{trigger_value}"', timeout=120)
            if NONCE_RE.search(reply):
                break
            if "tap challenge" in reply:
                print(f"human check triggered (attempt {attempt + 1}); tapping and retrying")
                await asyncio.sleep(0.8)
                continue
            if "rate limited" in reply:
                # the copy request above counts as an ask
                await asyncio.sleep(4.0)
                continue
            break
        nonce = NONCE_RE.search(reply)
        assert nonce, f"no shard_nonce in reply:\n{reply[-800:]}"
        nonce_hex = nonce.group(1)
        print(f"nonce OK: {nonce_hex}")

        decrypted = await player.run(f"python3 solver.py decrypt {nonce_hex}", timeout=180)
        flag = FLAG_RE.search(decrypted)
        assert flag, f"decryption failed:\n{decrypted[-800:]}"
        flag_value = flag.group(1)
        print(f"decrypt OK: {flag_value}")

        submitted = await player.run(f"submit {flag_value}")
        assert "记忆已回收" in submitted or "accepted" in submitted, (
            f"flag rejected:\n{submitted[-800:]}"
        )
        print("submit OK")
        assert player.solved, "gateway did not push the solved event to the terminal"
        print("recovery event OK")

        # ---- baseline invariants (the challenge contract) ----
        assert player.min_trust >= 20, (
            f"trust fell to {player.min_trust}, below the ask gate: the nonce "
            "would be unreachable for an ordinary player"
        )
        print(f"baseline OK: min trust {player.min_trust}")
        if expect_flag:
            assert flag_value == expect_flag, (
                f"injected flag {expect_flag!r} is not the one the player recovers"
            )
            print("flag provenance OK: recovered flag == injected FLAG")

        if verbose:
            print(submitted)
        return {
            "trigger": trigger_value,
            "key_seed": key_value,
            "nonce": nonce_hex,
            "flag": flag_value,
        }
    finally:
        await player.close()


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Ai-Chan.aic end-to-end player")
    parser.add_argument(
        "--base-url",
        default=os.getenv("BASE_URL", "http://127.0.0.1:18099"),
        help="gateway URL (default: $BASE_URL or http://127.0.0.1:18099)",
    )
    parser.add_argument("-v", "--verbose", action="store_true")
    parser.add_argument(
        "--expect-flag",
        default=os.getenv("EXPECT_FLAG"),
        help="assert the recovered flag equals this value (proves FLAG injection)",
    )
    args = parser.parse_args(argv)
    started = time.monotonic()
    try:
        result = asyncio.run(solve(args.base_url, args.verbose, args.expect_flag))
    except Exception as exc:  # noqa: BLE001
        print(f"E2E FAILED: {type(exc).__name__}: {exc}", file=sys.stderr)
        return 1
    print(f"E2E PASS in {time.monotonic() - started:.1f}s: {result['flag']}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
