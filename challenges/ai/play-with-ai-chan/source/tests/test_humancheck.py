from __future__ import annotations

from app.humancheck import BehaviorTracker


def test_trust_starts_high_and_drops_on_automation_signals():
    tracker = BehaviorTracker()
    assert tracker.trust == 90
    tracker.record_key(
        {
            "ts": 100.0,
            "trusted": False,
            "focus": False,
            "kind": "virtual",
            "_bad_click": True,
        }
    )
    assert tracker.trust < 90


def test_env_penalty_drops_trust():
    tracker = BehaviorTracker()
    tracker.env_penalty({"webdriver": True, "ua": "HeadlessChrome", "plugins": 0})
    assert tracker.trust < 90


def test_passed_human_check_restores_trust():
    tracker = BehaviorTracker()
    tracker.trust = 0
    tracker.add_trust(25)
    assert tracker.trust == 25
    # Capped at 100, never above.
    tracker.add_trust(500)
    assert tracker.trust == 100


def test_recover_restores_trust_over_time():
    tracker = BehaviorTracker()
    tracker.trust = 10
    tracker.recover()
    assert tracker.trust == 11


def test_steady_typing_cannot_drain_trust():
    """Regression: the timing rule used to fire on every keystroke."""
    tracker = BehaviorTracker()
    for i in range(60):
        tracker.record_key({"ts": i * 40.0, "trusted": True, "focus": True})
    assert tracker.trust >= 80


def test_human_jitter_never_triggers_the_timing_rule():
    tracker = BehaviorTracker()
    gaps = [120, 95, 160, 88, 210, 75, 140, 180, 100, 130] * 6
    ts = 0.0
    for gap in gaps:
        ts += gap
        tracker.record_key({"ts": ts, "trusted": True, "focus": True})
    assert tracker.trust == 90


def test_penalties_are_rate_limited():
    tracker = BehaviorTracker()
    for _ in range(5):
        tracker.record_key({"ts": 1.0, "trusted": False, "focus": False})
    # untrusted(-20) + unfocused(-5) once, the rest hits the cooldown
    assert tracker.trust == 65


def test_env_penalty_is_one_shot():
    tracker = BehaviorTracker()
    env = {"webdriver": True, "ua": "HeadlessChrome", "plugins": 0}
    tracker.env_penalty(env)
    first = tracker.trust
    tracker.env_penalty(env)
    assert tracker.trust == first
