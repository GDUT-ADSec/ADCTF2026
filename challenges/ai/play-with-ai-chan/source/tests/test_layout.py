from __future__ import annotations

import random

from app.layout import build_layout


def test_layout_has_all_keys_and_geometry():
    layout = build_layout(random.Random(7))
    assert layout.keys["a"].shift == "A"
    assert layout.keys["Enter"].special is True
    assert layout.contains("a", layout.keys["a"].x + 1, layout.keys["a"].y + 1)
    assert not layout.contains("a", 0, 0)
    assert layout.validate_text("a", "a")
    assert layout.validate_text("a", "A")
    assert not layout.validate_text("a", "b")
    assert layout.validate_text("Enter", "\r")
    assert not layout.validate_text("Enter", "x")


def test_row_permutation_changes_positions():
    a = build_layout(random.Random(1))
    b = build_layout(random.Random(2))
    a_pos = {k: (v.x, v.y) for k, v in a.keys.items()}
    b_pos = {k: (v.x, v.y) for k, v in b.keys.items()}
    assert a_pos != b_pos
