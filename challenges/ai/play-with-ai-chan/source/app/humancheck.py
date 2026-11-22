from __future__ import annotations

import statistics
import time
from collections import deque
from dataclasses import dataclass, field
from typing import Any


@dataclass
class BehaviorTracker:
    max_gap_samples: int = 20
    gaps: deque[float] = field(default_factory=lambda: deque(maxlen=20))
    pointer: deque[tuple[float, float, float]] = field(default_factory=lambda: deque(maxlen=80))
    # Trust score: 90 = normal human baseline, 0 = automated/locked out.
    # Higher is better; anomalies subtract, passed checks restore.
    trust: int = 90
    key_count: int = 0
    trusted_false: int = 0
    unfocused: int = 0
    out_of_bounds: int = 0
    paste_count: int = 0
    rejected_keys: int = 0
    paste_bytes: int = 0
    last_ts: float = 0.0
    # rule name -> monotonic time of the last penalty.  Every rule is
    # rate limited: a single odd keystroke must not drain the whole score.
    _last_penalty: dict[str, float] = field(default_factory=dict)

    # ------------------------------------------------------------------ rules
    def _penalise(self, rule: str, amount: int, cooldown: float) -> bool:
        """Apply a penalty at most once per ``cooldown`` seconds."""
        now = time.monotonic()
        last = self._last_penalty.get(rule, 0.0)
        if now - last < cooldown:
            return False
        self._last_penalty[rule] = now
        self.lose_trust(amount)
        return True

    def record_key(self, msg: dict[str, Any]) -> None:
        self.key_count += 1
        try:
            ts = float(msg.get("ts", 0.0))
        except (TypeError, ValueError):
            ts = 0.0
        if self.last_ts and ts > self.last_ts:
            gap = ts - self.last_ts
            if 0 < gap < 2000:
                self.gaps.append(gap)
        if ts > self.last_ts:
            self.last_ts = ts
        if msg.get("trusted") is False:
            self.trusted_false += 1
            self._penalise("untrusted", 20, 30.0)
        if msg.get("focus") is False:
            self.unfocused += 1
            self._penalise("unfocused", 5, 20.0)
        if msg.get("kind") == "virtual" and msg.get("_bad_click"):
            self.out_of_bounds += 1
            self._penalise("bad_click", 10, 15.0)

        # Machine-perfect timing: this used to fire on *every* keystroke and
        # drained a normal player's trust (three hits during the handshake).
        # Require a full sample window, an inhumanly fast median, and low
        # spread - then penalise once every 30 s instead of once per key.
        gaps = list(self.gaps)
        if len(gaps) >= 20:
            try:
                if statistics.median(gaps) < 60 and statistics.pstdev(gaps) < 4.0:
                    self._penalise("robotic", 8, 30.0)
            except statistics.StatisticsError:
                pass

    def note_rejected_key(self) -> None:
        """Count keys that are not in the layout; never penalised."""
        self.rejected_keys += 1

    def record_paste(self, size: int) -> None:
        """Clipboard input is allowed; it is recorded but not penalised."""
        self.paste_count += 1
        self.paste_bytes += max(0, size)

    def record_pointer(self, x: float, y: float, ts: float) -> None:
        if len(self.pointer) > 0:
            last_x, last_y, last_t = self.pointer[-1]
            if abs(x - last_x) > 800 or abs(y - last_y) > 500:
                self._penalise("pointer_jump", 5, 10.0)
        self.pointer.append((float(x), float(y), float(ts)))

    def pointer_samples_since(self, ts: float) -> int:
        return sum(1 for _, _, t in self.pointer if t >= ts)

    def lose_trust(self, amount: int) -> None:
        # Higher trust is better; anomalies subtract from it.
        self.trust = max(0, min(100, self.trust - int(amount)))

    def add_trust(self, amount: int) -> None:
        """Restore trust, e.g. after a passed tap challenge.

        Without this a client whose trust fell below the AI gate (20) could
        never ask Ai-Chan again, which would make the nonce unobtainable.
        """
        self.trust = max(0, min(100, self.trust + int(amount)))

    def recover(self) -> None:
        if self.trust < 100:
            self.trust = min(100, self.trust + 1)

    def env_penalty(self, env: dict[str, Any]) -> None:
        """One-shot penalty for an obviously automated environment.

        Only the first report is scored; re-sending ``env`` (the browser does
        it on every reconnect) must not stack.
        """
        if self._last_penalty.get("env", 0.0):
            return
        self._last_penalty["env"] = time.monotonic()
        ua = str(env.get("ua", "")).lower()
        if env.get("webdriver"):
            self.lose_trust(30)
        if "headless" in ua:
            self.lose_trust(20)
        try:
            if int(env.get("plugins", 1)) == 0:
                self.lose_trust(10)
        except (TypeError, ValueError):
            pass
        if str(env.get("webgl", "")).lower() in {"swiftshader", "llvmpipe"}:
            self.lose_trust(10)
        try:
            if float(env.get("outerWidth", 1)) <= 0 or float(env.get("outerHeight", 1)) <= 0:
                self.lose_trust(15)
        except (TypeError, ValueError):
            pass

    def snapshot(self) -> dict[str, Any]:
        return {
            "trust": self.trust,
            "key_count": self.key_count,
            "median_gap": round(statistics.median(self.gaps), 2) if self.gaps else None,
            "trusted_false": self.trusted_false,
            "rejected_keys": self.rejected_keys,
            "unfocused": self.unfocused,
        }
