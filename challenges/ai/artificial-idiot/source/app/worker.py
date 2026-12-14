from __future__ import annotations

import logging
import threading
import time

from . import agent

log = logging.getLogger(__name__)


class TokenBucket:
    def __init__(self, rate: float, burst: int):
        self.rate = max(0.01, float(rate))
        self.capacity = max(1, int(burst))
        self.tokens = float(self.capacity)
        self.updated = time.monotonic()
        self.lock = threading.Lock()

    def acquire(self) -> None:
        while True:
            with self.lock:
                now = time.monotonic()
                self.tokens = min(self.capacity, self.tokens + (now - self.updated) * self.rate)
                self.updated = now
                if self.tokens >= 1.0:
                    self.tokens -= 1.0
                    return
                wait = (1.0 - self.tokens) / self.rate
            time.sleep(min(max(wait, 0.05), 1.0))


class Worker:
    def __init__(self, app):
        self.app = app
        self.db = app.config["DB"]
        self.settings = app.config["SETTINGS"]
        self.limiter = TokenBucket(
            getattr(self.settings, "llm_rate_per_sec", 0.5),
            getattr(self.settings, "llm_burst", 3),
        )
        self.stop_event = threading.Event()
        self.thread: threading.Thread | None = None

    def run_forever(self) -> None:
        log.info("agent worker started")
        while not self.stop_event.is_set():
            try:
                turn = self.db.claim_turn()
                if turn is None:
                    self.stop_event.wait(1.0)
                    continue
                agent.run_turn(self.db, self.settings, turn["id"], self.limiter)
            except Exception:
                log.exception("worker loop error")
                self.stop_event.wait(1.0)

    def start(self) -> None:
        if self.thread and self.thread.is_alive():
            return
        self.thread = threading.Thread(target=self.run_forever, name="agent-worker", daemon=True)
        self.thread.start()


def start_worker(app) -> Worker | None:
    if not app.config.get("START_WORKER", True):
        return None
    worker = Worker(app)
    app.config["WORKER"] = worker
    worker.start()
    return worker


def process_next(app) -> bool:
    """Process one due turn synchronously (used by tests and maintenance)."""
    db = app.config["DB"]
    settings = app.config["SETTINGS"]
    turn = db.claim_turn()
    if turn is None:
        return False
    agent.run_turn(db, settings, turn["id"], None)
    return True


def process_all(app, max_turns: int = 50) -> int:
    count = 0
    for _ in range(max_turns):
        if not process_next(app):
            break
        count += 1
    return count
