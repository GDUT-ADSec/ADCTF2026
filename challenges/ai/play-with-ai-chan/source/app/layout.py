from __future__ import annotations

import random
import secrets
from dataclasses import dataclass, field
from typing import Any


# (logical key, shifted character)
ROWS: list[list[tuple[str, str | None]]] = [
    [("`", "~"), ("1", "!"), ("2", "@"), ("3", "#"), ("4", "$"), ("5", "%"), ("6", "^"),
     ("7", "&"), ("8", "*"), ("9", "("), ("0", ")"), ("-", "_"), ("=", "+")],
    [("q", "Q"), ("w", "W"), ("e", "E"), ("r", "R"), ("t", "T"), ("y", "Y"),
     ("u", "U"), ("i", "I"), ("o", "O"), ("p", "P"), ("[", "{"), ("]", "}")],
    [("a", "A"), ("s", "S"), ("d", "D"), ("f", "F"), ("g", "G"), ("h", "H"),
     ("j", "J"), ("k", "K"), ("l", "L"), (";", ":"), ("'", '"')],
    [("z", "Z"), ("x", "X"), ("c", "C"), ("v", "V"), ("b", "B"), ("n", "N"),
     ("m", "M"), (",", "<"), (".", ">"), ("/", "?")],
]

SPECIALS: list[tuple[str, int]] = [
    ("Ctrl", 118),
    ("Shift", 130),
    ("Space", 300),
    ("Backspace", 150),
    ("Enter", 150),
]

SPECIAL_TEXT = {
    "Ctrl": "",
    "Space": " ",
    "Backspace": "\b",
    "Enter": "\r",
    "Tab": "\t",
    "Shift": "",
}

CANVAS_W = 1000
CANVAS_H = 430


@dataclass
class Key:
    key: str
    shift: str | None
    label: str
    shift_label: str
    x: float
    y: float
    w: float
    h: float
    special: bool = False

    def as_dict(self) -> dict[str, Any]:
        return {
            "key": self.key,
            "shift": self.shift,
            "label": self.label,
            "shift_label": self.shift_label,
            "x": round(self.x, 2),
            "y": round(self.y, 2),
            "w": round(self.w, 2),
            "h": round(self.h, 2),
            "special": self.special,
        }


@dataclass
class Layout:
    rows: list[list[Key]]
    keys: dict[str, Key] = field(default_factory=dict)
    canvas: tuple[int, int] = (CANVAS_W, CANVAS_H)

    def as_dict(self) -> dict[str, Any]:
        return {
            "canvas": {"w": self.canvas[0], "h": self.canvas[1]},
            "rows": [[k.as_dict() for k in row] for row in self.rows],
        }

    def contains(self, key: str, x: float, y: float, tolerance: float = 2.0) -> bool:
        item = self.keys.get(key)
        if not item:
            return False
        return (
            item.x - tolerance <= float(x) <= item.x + item.w + tolerance
            and item.y - tolerance <= float(y) <= item.y + item.h + tolerance
        )

    def validate_text(self, key: str, text: str) -> bool:
        item = self.keys.get(key)
        if not item:
            return False
        if item.special:
            return SPECIAL_TEXT.get(item.key) == text
        return text in {item.key, item.shift}


def _row_geometry(n: int, y: float, key_w: float = 58.0, gap: float = 8.0) -> tuple[float, list[float]]:
    total = n * key_w + (n - 1) * gap
    start = (CANVAS_W - total) / 2
    return key_w, [start + i * (key_w + gap) for i in range(n)]


def build_layout(rng: random.Random | None = None) -> Layout:
    rng = rng or random.SystemRandom()
    rows: list[list[Key]] = []
    top = 22.0
    row_h = 62.0
    gap_y = 10.0

    for r_index, base_row in enumerate(ROWS):
        items = list(base_row)
        rng.shuffle(items)
        key_w, xs = _row_geometry(len(items), top + r_index * (row_h + gap_y))
        row: list[Key] = []
        for x, (logical, shifted) in zip(xs, items):
            row.append(
                Key(
                    key=logical,
                    shift=shifted,
                    label=logical,
                    shift_label=shifted or logical,
                    x=x,
                    y=top + r_index * (row_h + gap_y),
                    w=key_w,
                    h=row_h,
                )
            )
        rows.append(row)

    bottom_y = top + len(ROWS) * (row_h + gap_y)
    gap = 10.0
    total = sum(w for _, w in SPECIALS) + gap * (len(SPECIALS) - 1)
    x = (CANVAS_W - total) / 2
    bottom: list[Key] = []
    for name, width in SPECIALS:
        bottom.append(
            Key(
                key=name,
                shift=None,
                label=name,
                shift_label=name,
                x=x,
                y=bottom_y,
                w=width,
                h=row_h,
                special=True,
            )
        )
        x += width + gap
    rng.shuffle(bottom)
    # Recompute the shuffled bottom row left-to-right while preserving widths.
    widths = [k.w for k in bottom]
    total = sum(widths) + gap * (len(widths) - 1)
    x = (CANVAS_W - total) / 2
    for k, width in zip(bottom, widths):
        k.x = x
        k.w = width
        x += width + gap
    rows.append(bottom)

    flat = {k.key: k for row in rows for k in row}
    return Layout(rows=rows, keys=flat)


def make_entry_phrase(length: int = 12) -> str:
    alphabet = "abcdefghjkmnpqrstuvwxyz23456789-"
    return "".join(secrets.choice(alphabet) for _ in range(length))
