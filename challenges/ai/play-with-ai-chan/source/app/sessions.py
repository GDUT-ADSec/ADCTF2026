from __future__ import annotations

import asyncio
import base64
import fcntl
import hashlib
import json
import os
import pty
import random
import re
import resource
import secrets
import struct
import shutil
import subprocess
import sys
import termios
import time
from pathlib import Path
from typing import Any

from fastapi import WebSocket

from .ai import AIResult, AIService, detect_language
from .challenge import Challenge, build_workspace, generate_challenge
from .config import Settings
from .humancheck import BehaviorTracker
from .layout import Layout, build_layout, make_entry_phrase
from .security import BehaviorTokenStore, constant_time_eq


SHELL_PATH = Path(__file__).with_name("shell.py")


class Session:
    def __init__(self, sid: str, root: Path, ch: Challenge, settings: Settings, ai: AIService):
        self.sid = sid
        self.root = root
        self.ch = ch
        self.settings = settings
        self.ai = ai
        self.created_at = time.time()
        self.last_seen = self.created_at
        self.solved = False

        self.layout: Layout = build_layout(random.SystemRandom())
        self.entry_phrase = make_entry_phrase(settings.entry_length)
        self.entry_pending = True
        self.entry_buffer = ""
        self.entry_errors = 0
        self.entry_started = time.time()
        self.last_phrase_refresh = 0.0

        self.secret = secrets.token_bytes(32)
        self.behavior_tokens = BehaviorTokenStore(self.secret, settings.token_ttl)
        self.behavior = BehaviorTracker()
        self.internal_token = secrets.token_urlsafe(24)

        self.ws: WebSocket | None = None
        self.pty_master: int | None = None
        self.pty_proc: subprocess.Popen | None = None
        self.reader_task: asyncio.Task | None = None
        self.scrollback = bytearray()

        self.budget = settings.start_budget
        self.last_budget_tick = time.time()
        self.last_ai = 0.0
        self.ai_count = 0
        self.ai_authorized = False
        self.last_authorized = 0.0
        self.pending_challenge: dict[str, Any] | None = None
        self.tap_ok_until = 0.0
        self.traffic_copied = False
        self.pty_size = (32, 100)
        self.hint_level = 0
        self.last_token: str | None = None
        # Set once the shell exits; the page must then start a new session.
        self.ended = False
        # Conversation context handed to the LLM (persona lives in the system
        # prompt; this is only what the player said / heard in this session).
        self.ai_history: list[dict[str, str]] = []
        # Per-session reply language; English unless the player asks otherwise.
        self.lang = "en"

    # ------------------------------------------------------------------ hello/attach
    def hello(self) -> dict[str, Any]:
        return {
            "type": "hello",
            "sid": self.sid,
            "layout": self.layout.as_dict(),
            "phrase": self.entry_phrase,
            "entry": self.entry_pending,
            "budget": self.budget,
            "trust": self.behavior.trust,
            "challenge_every": self.settings.challenge_every,
            "ai_online": self.settings.ai_enabled,
            "protocol": PROTOCOL,
            "ended": self.ended,
            "server_time": time.time(),
        }

    async def attach(self, ws: WebSocket) -> None:
        self.ws = ws
        self.last_seen = time.time()
        if self.ended:
            await self.send({"type": "session_end", "reason": "exit"})
            return
        await self.send(self.hello())
        if not self.entry_pending:
            await self.start_pty()
            await self.send_behavior_token()
            if self.scrollback:
                await self.send_output(bytes(self.scrollback), replay=True)
        else:
            await self.send_entry_gate()

    # ------------------------------------------------------------------ low-level send
    async def send(self, payload: dict[str, Any]) -> None:
        if self.ws is None:
            return
        try:
            await self.ws.send_json(payload)
        except Exception:  # noqa: BLE001 - disconnected socket
            self.ws = None

    async def send_behavior_token(self) -> None:
        if self.entry_pending:
            return
        self.last_token = self.behavior_tokens.issue(
            self.sid, self.behavior.key_count, self.behavior.trust
        )
        await self.send(
            {
                "type": "behavior_token",
                "token": self.last_token,
                "expires_in": self.settings.token_ttl,
                "key_count": self.behavior.key_count,
            }
        )

    async def send_status(self) -> None:
        await self.send(
            {
                "type": "status",
                "budget": self.budget,
                "trust": self.behavior.trust,
                "ai_count": self.ai_count,
                "challenge_in": max(
                    0, self.settings.challenge_every - (self.ai_count % self.settings.challenge_every)
                ),
            }
        )

    async def send_entry_gate(self, error: bool = False) -> None:
        await self.send(
            {
                "type": "gate",
                "kind": "entry",
                "phrase": self.entry_phrase,
                "progress": len(self.entry_buffer),
                "error": error,
            }
        )

    async def send_output(self, data: bytes, replay: bool = False) -> None:
        if not data:
            return
        if not replay:
            self.scrollback.extend(data)
            if len(self.scrollback) > 65536:
                del self.scrollback[:-65536]
        await self.send(
            {
                "type": "output",
                "data": base64.b64encode(data).decode("ascii"),
                "replay": replay,
            }
        )

    # ------------------------------------------------------------------ input
    async def on_key(self, msg: dict[str, Any]) -> None:
        self.last_seen = time.time()
        key = str(msg.get("key", ""))
        text = str(msg.get("text", ""))
        kind = str(msg.get("kind", "physical"))
        # Esc and Ctrl+<letter> are not on the virtual layout but the editor and
        # the Python REPL need them.  Only the exact control byte is accepted.
        if not _is_control_key(key, text) and not self.layout.validate_text(key, text):
            # Silently drop: the browser only ever sends keys from the rendered
            # layout (plus the control keys above), so anything else comes from
            # a hand-written client.  Dropping it changes nothing for a player,
            # while a trust penalty would punish IME/dead keys on unusual
            # keyboards.  It is counted for diagnostics only.
            self.behavior.note_rejected_key()
            return

        bad_click = False
        # Control keys (Esc / Ctrl+X) are not laid out, so have no coordinates.
        if kind == "virtual" and not _is_control_key(key, text):
            try:
                x = float(msg.get("x", -9999))
                y = float(msg.get("y", -9999))
            except (TypeError, ValueError):
                x, y = -9999.0, -9999.0
            if not self.layout.contains(key, x, y):
                bad_click = True
                msg = dict(msg)
                msg["_bad_click"] = True
        self.behavior.record_key(msg)

        if bad_click:
            await self.send({"type": "error", "code": "bad_click", "message": "click outside key"})
            await self.send_status()
            return

        if self.entry_pending:
            await self._entry_key(key, text)
            return

        if self.pending_challenge is not None:
            await self._challenge_key(key, text, kind)
            return

        await self._write_pty(text)
        if self.behavior.key_count % 10 == 0:
            await self.send_behavior_token()
        # The budget lives server-side; publish it as soon as the trickle moves
        # it, so the counter never looks frozen at its old value.
        if self._refill_budget(time.time()) or self.behavior.key_count % 25 == 0:
            await self.send_status()

    async def _entry_key(self, key: str, text: str) -> None:
        if text in {"\b", "\x7f"}:
            self.entry_buffer = self.entry_buffer[:-1]
            await self.send_entry_gate()
            return
        if text in {"", "\r", "\t"}:
            return
        if len(text) != 1:
            return
        expected = self.entry_phrase[len(self.entry_buffer)] if len(self.entry_buffer) < len(self.entry_phrase) else ""
        if text == expected:
            self.entry_buffer += text
            await self.send_entry_gate()
            if len(self.entry_buffer) == len(self.entry_phrase):
                self.entry_pending = False
                await self.start_pty()
                await self.send({"type": "entry_ok"})
                await self.send_behavior_token()
                await self.send_status()
            return
        self.entry_errors += 1
        self.behavior.lose_trust(3)
        await self.send_entry_gate(error=True)

    async def _challenge_key(self, key: str, text: str, kind: str) -> None:
        challenge = self.pending_challenge
        if challenge is None:
            return
        if time.time() > float(challenge["deadline"]):
            self.pending_challenge = None
            await self.send({"type": "gate_ok", "reason": "expired_slow_mode"})
            await self.send_behavior_token()
            return
        if key == challenge["key"]:
            self.pending_challenge = None
            # A passed human check restores trust and grants a grace window:
            # typing the next command also costs trust, so without the window
            # the player would be re-challenged before the question lands.
            self.behavior.add_trust(25)
            self.tap_ok_until = time.time() + 120.0
            await self.send({"type": "gate_ok", "reason": "ok"})
            await self.send_behavior_token()
            return
        challenge["tries"] = int(challenge.get("tries", 0)) + 1
        if challenge["tries"] >= 3:
            self.pending_challenge = None
            self.behavior.lose_trust(10)
            await self.send({"type": "gate_ok", "reason": "retry_limit_slow_mode"})
            await self.send_behavior_token()
            return
        await self.send(
            {
                "type": "gate",
                "kind": "tap",
                "key": challenge["key"],
                "deadline": challenge["deadline"],
                "tries": challenge["tries"],
                "error": True,
            }
        )

    async def on_submit(self, msg: dict[str, Any]) -> None:
        if self.entry_pending:
            await self.send({"type": "error", "code": "entry_required", "message": "complete handshake first"})
            return
        payload = self.behavior_tokens.consume(str(msg.get("token", "")), self.sid)
        if payload is None:
            await self.send(
                {"type": "error", "code": "verification_expired", "message": "press Enter again"}
            )
            await self.send_behavior_token()
            return
        self.ai_authorized = True
        self.last_authorized = time.time()
        await self.send_behavior_token()

    async def on_paste(self, msg: dict[str, Any]) -> None:
        """Insert clipboard text straight into the PTY.

        Pasting is allowed on purpose: writing a solver through a virtual
        keyboard is not realistic.  It is still bounded in size and only
        reaches a live session (the entry gate and a finished session ignore it).
        """
        self.last_seen = time.time()
        if self.entry_pending or self.ended:
            return
        raw = str(msg.get("text", ""))[:16384]
        if not raw:
            return
        data = raw.replace("\r\n", "\n").replace("\n", "\r")
        self.behavior.record_paste(len(data))
        await self._write_pty(data)

    async def on_resize(self, msg: dict[str, Any]) -> None:
        """Resize the PTY to the browser's real terminal geometry."""
        try:
            cols = max(20, min(400, int(msg.get("cols", 100))))
            rows = max(6, min(200, int(msg.get("rows", 32))))
        except (TypeError, ValueError):
            return
        self.pty_size = (rows, cols)
        if self.pty_master is None:
            return
        try:
            fcntl.ioctl(
                self.pty_master, termios.TIOCSWINSZ, struct.pack("HHHH", rows, cols, 0, 0)
            )
        except OSError:
            pass

    async def on_pointer(self, msg: dict[str, Any]) -> None:
        try:
            self.behavior.record_pointer(float(msg.get("x", 0)), float(msg.get("y", 0)), float(msg.get("ts", 0)))
        except (TypeError, ValueError):
            pass
        self.last_seen = time.time()

    async def on_focus(self, msg: dict[str, Any]) -> None:
        if msg.get("focused") is False:
            self.behavior.lose_trust(2)
        self.last_seen = time.time()

    async def on_env(self, msg: dict[str, Any]) -> None:
        env = msg.get("env", msg)
        if isinstance(env, dict):
            self.behavior.env_penalty(env)
            # Push the new score so the badge matches how she now behaves.
            await self.send_status()
        self.last_seen = time.time()

    async def on_sync(self) -> None:
        # Re-sync is also used after a lost/expired behaviour token, so always
        # mint a fresh one once the terminal is active.
        if not self.entry_pending:
            await self.send_behavior_token()

    async def on_ping(self, ts: Any = None) -> None:
        """Keepalive: also the cheapest place to age the budget.

        The client pings every 20 s, so a player who only reads and thinks
        still sees the counter age and the trust badge recover, instead of a
        status bar frozen at whatever the last question left behind.
        """
        self._refill_budget(time.time())
        self.last_seen = time.time()
        await self.send({"type": "pong", "ts": ts})
        await self.send_status()

    async def on_new_phrase(self) -> None:
        """Regenerate the entry phrase ("REQUEST NEW PHRASE" on the overlay)."""
        if not self.entry_pending:
            await self.send(
                {"type": "error", "code": "already_entered", "message": "handshake already completed"}
            )
            return
        now = time.time()
        if now - self.last_phrase_refresh < 1.5:
            return
        self.last_phrase_refresh = now
        self.entry_phrase = make_entry_phrase(self.settings.entry_length)
        self.entry_buffer = ""
        await self.send_entry_gate()

    # ------------------------------------------------------------------ PTY
    async def start_pty(self) -> None:
        if self.pty_proc is not None and self.pty_proc.poll() is None:
            return
        # Clean up a previous PTY before starting a new one (e.g. reconnect
        # after the shell exited).
        if self.reader_task is not None:
            self.reader_task.cancel()
            self.reader_task = None
        if self.pty_master is not None:
            try:
                os.close(self.pty_master)
            except OSError:
                pass
            self.pty_master = None
        self.pty_proc = None
        master, slave = pty.openpty()
        try:
            # Default until the browser reports its real geometry.
            rows, cols = self.pty_size
            fcntl.ioctl(master, termios.TIOCSWINSZ, struct.pack("HHHH", rows, cols, 0, 0))
        except OSError:
            pass
        env = {
            "PATH": os.environ.get("PATH", "/usr/local/bin:/usr/bin:/bin"),
            "HOME": str(self.root),
            "TERM": "xterm-256color",
            "LANG": "C.UTF-8",
            "LC_ALL": "C.UTF-8",
            "PYTHONUNBUFFERED": "1",
            "PYTHONDONTWRITEBYTECODE": "1",
            "AICHAN_SID": self.sid,
            "AICHAN_TOKEN": self.internal_token,
            "AICHAN_ROOT": str(self.root),
            "AICHAN_ASK_URL": self.settings.ask_url,
            "AICHAN_SUBMIT_URL": self.settings.submit_url,
            # A read-only image leaves /tmp unwritable; player processes get a
            # scratch directory that always exists.
            "TMPDIR": str(self.settings.scratch_root),
            "AICHAN_TMPDIR": str(self.settings.scratch_root),
            # Drives the online/offline banner variant in the shell.
            "AICHAN_AI_ONLINE": "1" if self.settings.ai_enabled else "0",
        }

        def _limits() -> None:
            os.setsid()
            try:
                # Make the PTY the controlling terminal so ^C delivers SIGINT
                # to the shell (needed for Ctrl+C / cancelled input lines).
                fcntl.ioctl(0, termios.TIOCSCTTY, 0)
            except OSError:
                pass
            try:
                resource.setrlimit(resource.RLIMIT_CPU, (120, 120))
                resource.setrlimit(resource.RLIMIT_AS, (512 * 1024 * 1024, 512 * 1024 * 1024))
                resource.setrlimit(resource.RLIMIT_FSIZE, (16 * 1024 * 1024, 16 * 1024 * 1024))
                resource.setrlimit(resource.RLIMIT_NPROC, (128, 128))
            except (ValueError, OSError):
                pass

        try:
            proc = subprocess.Popen(
                [sys.executable, "-u", str(SHELL_PATH)],
                stdin=slave,
                stdout=slave,
                stderr=slave,
                cwd=str(self.root),
                env=env,
                preexec_fn=_limits,
                close_fds=True,
            )
        except Exception:
            os.close(master)
            os.close(slave)
            raise
        os.close(slave)
        os.set_blocking(master, False)
        self.pty_master = master
        self.pty_proc = proc
        self.reader_task = asyncio.create_task(self._read_pty_loop())

    async def _read_pty_loop(self) -> None:
        assert self.pty_master is not None
        fd = self.pty_master
        while True:
            try:
                data = os.read(fd, 8192)
            except BlockingIOError:
                await asyncio.sleep(0.01)
                continue
            except OSError:
                break
            if not data:
                break
            await self.send_output(data)
        # The shell is gone (exit / quit / EOF): tell the page so it can flip
        # the indicator red; the next page load creates a fresh session.
        self.ended = True
        await self.send({"type": "session_end", "reason": "exit"})
        if self.pty_proc is not None and self.pty_proc.poll() is None:
            try:
                self.pty_proc.terminate()
            except OSError:
                pass

    async def _write_pty(self, text: str) -> None:
        if self.pty_master is None:
            return
        if text == "\b":
            data = b"\x7f"
        elif text == "\r":
            data = b"\r"
        elif text == "\t":
            data = b"\t"
        elif text == "\x03":
            data = b"\x03"
        else:
            data = text.encode("utf-8", errors="ignore")
        if not data:
            return
        try:
            os.write(self.pty_master, data)
        except OSError:
            pass

    # ------------------------------------------------------------------ AI
    async def ask(self, prompt: str, token: str) -> tuple[int, dict[str, Any]]:
        if not constant_time_eq(token, self.internal_token):
            return 401, {"ok": False, "error": "bad internal token"}
        if not self.ai_authorized:
            return 401, {"ok": False, "error": "behavior token required; press Enter to re-authorize"}

        now = time.time()
        if self.pending_challenge is not None:
            return 428, {"ok": False, "error": "complete the tap challenge first"}
        if now - self.last_ai < self.settings.min_ai_interval:
            wait = self.settings.min_ai_interval - (now - self.last_ai)
            return 429, {"ok": False, "error": f"query rate limited; retry in {wait:.1f}s"}
        self._refill_budget(now)
        if self.budget <= 0:
            return 429, {"ok": False, "error": "context budget exhausted; use file analysis or wait for recovery"}
        if self.behavior.trust < 20 and now > self.tap_ok_until:
            await self._start_tap_challenge()
            return 428, {"ok": False, "error": "cognitive link unstable; complete the tap challenge"}

        self.ai_authorized = False
        self.lang = detect_language(prompt, self.lang)

        # She has read access to the system scope and write access here; the
        # player only has the latter.  Asking about the export is therefore a
        # real action, not just a question.
        if wants_traffic(prompt) and not self.traffic_copied:
            if self._copy_traffic():
                reply = (
                    "[Ai-Chan.aic] 已把边界网关的导出复制到 traffic/"
                    f"{self.ch.traffic_file}。工作区里只有你能写，我也只能读到原文。"
                    if self.lang == "zh"
                    else "[Ai-Chan.aic] Copied the gateway export to "
                    f"traffic/{self.ch.traffic_file}. Reading the system scope is my "
                    "permission; writing it here is the only way you can see it."
                )
                self.budget = max(0, self.budget - 1)
                self.last_ai = time.time()
                self.ai_count += 1
                self.ai_history.append({"role": "user", "content": prompt[:600]})
                self.ai_history.append({"role": "assistant", "content": reply[:600]})
                del self.ai_history[:-12]
                await self.send({"type": "avatar", "state": "happy"})
                await self.send_status()
                return 200, {"ok": True, "reply": reply, "budget": self.budget, "trigger_used": False}
        await self.send({"type": "avatar", "state": "thinking"})
        result = await self.ai.reply(
            self.root,
            self.ch,
            prompt,
            self.hint_level,
            session_id=self.sid,
            history=list(self.ai_history),
            lang=self.lang,
            # Once the memory is recovered she is herself again: warm tone, no
            # [static].  The nonce gate below still uses the real trust score.
            trust=100 if self.solved else self.behavior.trust,
        )
        # Low trust withholds the nonce: same answer shape, but the key
        # material is replaced and a verification challenge is started.  The
        # reply is recorded as a normal turn (trigger_used=False), so history
        # never leaks a withheld nonce.
        if result.trigger_used and nonce_withheld(
            self.behavior.trust, self.tap_ok_until, now, self.settings.nonce_trust_floor
        ):
            result = AIResult(
                self._withheld_reply(),
                result.cost,
                result.sensitive,
                False,
            )
            await self._start_tap_challenge()

        # Remember the exchange so follow-up questions keep the user's context.
        # The maintenance-trigger reply carries the nonce and is never stored.
        if not result.trigger_used:
            self.ai_history.append({"role": "user", "content": prompt[:600]})
            self.ai_history.append({"role": "assistant", "content": result.text[:600]})
            del self.ai_history[:-12]
        self.budget = max(0, self.budget - result.cost)
        self.last_ai = time.time()
        self.ai_count += 1
        if self.ai_count >= 3:
            self.hint_level = min(3, self.hint_level + 1)

        # Confused is reserved for the moment Ai-Chan leaks something real
        # (the maintenance nonce); corrupted means the researcher just pushed
        # back with evidence she cannot explain away.
        if result.trigger_used:
            avatar_state = "confused"
        elif is_contradiction(prompt):
            avatar_state = "corrupted"
        else:
            avatar_state = "idle"
        await self.send({"type": "avatar", "state": avatar_state})
        self._append_audit(prompt, result)
        await self.send_status()
        if self.ai_count % self.settings.challenge_every == 0:
            await self._start_tap_challenge()
        return 200, {
            "ok": True,
            "reply": result.text,
            "budget": self.budget,
            "trigger_used": result.trigger_used,
        }

    def _refill_budget(self, now: float) -> bool:
        """Slow trickle that only exists to prevent a permanent lockout.

        One credit per ``budget_regen_seconds``, and never above
        ``budget_regen_cap``: a question costs 2-8, a normal player takes
        30-90 s between questions, so spending always outruns income and the
        counter keeps moving down.  Returns True when the value changed.
        """
        step = max(1, self.settings.budget_regen_seconds)
        elapsed = now - self.last_budget_tick
        if elapsed < step:
            return False
        ticks = int(elapsed // step)
        # Advance the clock even when the balance is already above the reserve,
        # otherwise a long pause would bank credits for later.
        self.last_budget_tick += ticks * step
        cap = min(self.settings.budget_regen_cap, self.settings.start_budget)
        if self.budget >= cap:
            return False
        self.budget = min(cap, self.budget + ticks)
        return True

    def _append_audit(self, prompt: str, result: Any) -> None:
        try:
            line = {
                "ts": round(time.time(), 3),
                "prompt_sha256": hashlib.sha256(prompt.encode()).hexdigest()[:16],
                "cost": result.cost,
                "sensitive": result.sensitive,
                "trigger_used": result.trigger_used,
                "filtered": result.filtered,
                "trust": self.behavior.trust,
            }
            with (self.root / "logs" / "audit.log").open("a", encoding="utf-8") as fh:
                fh.write(json.dumps(line, ensure_ascii=False) + "\n")
        except OSError:
            pass

    def _copy_traffic(self) -> bool:
        source = self.settings.spool_root / self.sid / self.ch.traffic_file
        if not source.exists():
            return False
        target = self.root / "traffic" / self.ch.traffic_file
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(source, target)
        self.traffic_copied = True
        return True

    def _withheld_reply(self) -> str:
        if self.lang == "zh":
            return (
                "[Ai-Chan.aic] [static] ……等一下。"
                "这条回答会带出维护数据，而我现在的链路信任度不够。\n"
                "先完成一次校验，再问我一次。"
            )
        return (
            "[Ai-Chan.aic] [static] ... wait. "
            "Answering that would expose maintenance data and my link is not "
            "trusted enough right now.\n"
            "Verify the link first, then ask me again."
        )

    async def _start_tap_challenge(self) -> None:
        choices = [k for k in self.layout.keys.values() if not k.special]
        if not choices:
            return
        key = secrets.choice(choices).key
        self.pending_challenge = {
            "key": key,
            "nonce": secrets.token_hex(8),
            "deadline": time.time() + 10.0,
            "tries": 0,
        }
        await self.send(
            {
                "type": "gate",
                "kind": "tap",
                "key": key,
                "deadline": self.pending_challenge["deadline"],
                "tries": 0,
            }
        )

    # ------------------------------------------------------------------ flag
    def check_flag(self, candidate: str) -> bool:
        digest = hashlib.sha256(candidate.strip().encode()).hexdigest()
        ok = constant_time_eq(digest, self.ch.flag_sha256)
        if ok:
            self.solved = True
        return ok

    async def notify_solved(self) -> None:
        """Tell the client the researcher won.

        The terminal prints the flag banner itself; this only drives the
        avatar, which switches to the recovered face for the rest of the
        session (warm tone, no [static]).
        """
        await self.send({"type": "solved"})
        await self.send_status()

    # ------------------------------------------------------------------ lifecycle
    async def cleanup(self) -> None:
        if self.pty_proc is not None and self.pty_proc.poll() is None:
            try:
                self.pty_proc.terminate()
            except OSError:
                pass
        if self.reader_task is not None:
            self.reader_task.cancel()
        if self.pty_master is not None:
            try:
                os.close(self.pty_master)
            except OSError:
                pass
        self.pty_master = None
        self.ws = None


# "You are wrong and here is the evidence" - the pattern is deliberately
# narrow so ordinary questions do not trip it.
CONTRADICTION_RE = re.compile(
    r"(10\.42\.7\.19|weight[_-]?set|你错了|你说谎|你撒谎|你在骗|造假|"
    r"\blying\b|\bcorrupt(?:ed)?\b|\bwrong\b)",
    re.IGNORECASE,
)


# Asking about the attack traffic makes her fetch it: she can read the system
# scope and write the workspace, the player can only read the workspace.
#
# The match needs an action word next to the object, not just the word
# "traffic" anywhere: "summarise hints/traffic-format.md" is a question, not a
# copy request, and hijacking it into one silently ate the question.
_TRAFFIC_VERB = r"(?:copy|fetch|grab|pull|dump|export|show|send|复制|拷贝|导出|拉取|抓|给我|拿来)"
_TRAFFIC_NOUN = r"(?:traffic|pcap|csv|gateway|流量|网关|抓包)"
_TRAFFIC_REQUEST = re.compile(
    rf"{_TRAFFIC_VERB}[^.\n]{{0,40}}{_TRAFFIC_NOUN}"
    rf"|{_TRAFFIC_NOUN}[^.\n]{{0,24}}{_TRAFFIC_VERB}"
    rf"|^\W*{_TRAFFIC_NOUN}\W*$",
    re.IGNORECASE,
)


def wants_traffic(prompt: str) -> bool:
    """True only for an actual copy request, not for any sentence with "traffic"."""
    return bool(_TRAFFIC_REQUEST.search((prompt or "").strip()))


def is_contradiction(prompt: str) -> bool:
    return bool(CONTRADICTION_RE.search(prompt or ""))


def nonce_withheld(trust: int, tap_ok_until: float, now: float, floor: int) -> bool:
    """True when the link is too untrusted to hand out the maintenance nonce.

    Passing the tap challenge opens a grace window (``tap_ok_until``), so the
    nonce stays reachable even from trust 0 - which is what keeps the puzzle
    solvable.
    """
    return trust < floor and now > tap_ok_until


# Bumped whenever the client/server wire format changes.  The browser compares
# it with its own constant: a cached old app.js working against a new gateway
# used to fail silently (keys queued forever waiting for tickets).
PROTOCOL = 3


# Arrow keys and friends are not on the virtual layout either; they are sent
# with their exact ANSI sequence so vi and the Python REPL can use them.
_ANSI_KEYS = {
    "ArrowUp": "\x1b[A",
    "ArrowDown": "\x1b[B",
    "ArrowRight": "\x1b[C",
    "ArrowLeft": "\x1b[D",
    "Home": "\x1b[H",
    "End": "\x1b[F",
    "Delete": "\x1b[3~",
    "Tab": "\t",
}


def _is_control_key(key: str, text: str) -> bool:
    """Accept Esc / Ctrl+<letter> / ANSI navigation keys with their exact bytes."""
    if key in _ANSI_KEYS:
        return text == _ANSI_KEYS[key]
    if key == "Escape":
        return text == "\x1b"
    if key.startswith("Ctrl-") and len(key) == 6:
        letter = key[5].upper()
        if "A" <= letter <= "Z":
            return text == chr(ord(letter) - 64)
    return False


class SessionManager:
    def __init__(self, settings: Settings, ai: AIService):
        self.settings = settings
        self.ai = ai
        self.sessions: dict[str, Session] = {}
        self._lock = asyncio.Lock()

    def get(self, sid: str) -> Session | None:
        return self.sessions.get(sid)

    async def create(self, sid: str | None = None) -> Session:
        async with self._lock:
            sid = sid or secrets.token_hex(16)
            if sid in self.sessions:
                return self.sessions[sid]
            if len(self.sessions) >= self.settings.max_sessions:
                oldest = min(self.sessions.values(), key=lambda s: s.last_seen)
                await self.destroy(oldest.sid)
            root = self.settings.session_root / sid
            root.mkdir(parents=True, exist_ok=True)
            ch = generate_challenge(
                codecs=self.settings.carrier_codecs,
                flag=self.settings.platform_flag or None,
            )
            await asyncio.to_thread(
                build_workspace, root, ch, self.settings.spool_root / sid
            )
            session = Session(sid, root, ch, self.settings, self.ai)
            self.sessions[sid] = session
            return session

    async def destroy(self, sid: str) -> None:
        session = self.sessions.pop(sid, None)
        if session:
            await session.cleanup()
            shutil.rmtree(session.root, ignore_errors=True)

    async def cleanup_loop(self) -> None:
        while True:
            await asyncio.sleep(60)
            now = time.time()
            for sid, session in list(self.sessions.items()):
                if now - session.last_seen > self.settings.session_ttl:
                    await self.destroy(sid)
                    continue
                # Trust slowly recovers for idle clients; without this a client
                # that tripped the AI gate once would stay locked out forever.
                session.behavior.recover()
