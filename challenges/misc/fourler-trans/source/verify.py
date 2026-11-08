#!/usr/bin/env python3
"""End-to-end checks for the generated v2 challenge artifacts."""
from __future__ import annotations

import json
import sys
from pathlib import Path

import numpy as np

_VENDOR = Path(__file__).resolve().parent / "vendor" / "soundfile_pkg"
if _VENDOR.exists():
    sys.path.insert(0, str(_VENDOR))

import soundfile as sf

from dsp import (
    SR_CAPTURE,
    SR_TARGET,
    decode_morse,
    demodulate_am,
)

ROOT = Path(__file__).resolve().parent
CAPTURE = ROOT / "dist" / "capture.wav"
TARGET_OGG = ROOT / "build" / "target_segment.ogg"
MANIFEST = ROOT / "build" / "manifest.json"
EXPECTED = "DFH1 7R4NSF0RM1NG"


def main() -> int:
    failures: list[str] = []

    if not CAPTURE.exists():
        failures.append(f"missing {CAPTURE}")
    else:
        s, sr = sf.read(CAPTURE, dtype="float32")
        if sr != SR_CAPTURE:
            failures.append(f"capture sample rate {sr} != {SR_CAPTURE}")
        if abs(len(s) / sr - 40.0) > 0.01:
            failures.append(f"capture duration {len(s)/sr:.3f}s != 40s")
        if CAPTURE.stat().st_size < 3_000_000:
            failures.append("capture too small")
        raw = CAPTURE.read_bytes()
        for token in (b"flag{", b"DFH1", b"Morse"):
            if token in raw:
                failures.append(f"capture leaks {token!r}")
        recovered = demodulate_am(s, sr)
        text = decode_morse(recovered, SR_TARGET)
        if EXPECTED.upper() not in text.upper():
            failures.append(f"capture decode failed: {text!r}")
        print(f"capture: {CAPTURE.stat().st_size/1e6:.2f} MB, decoded={text!r}")

    if TARGET_OGG.exists():
        y, sr = sf.read(TARGET_OGG, dtype="float32")
        text = decode_morse(y, sr)
        if EXPECTED.upper() not in text.upper():
            failures.append(f"OGG target decode failed: {text!r}")
        print(f"target OGG: {len(y)/sr:.3f}s, decoded={text!r}")

    if MANIFEST.exists():
        data = json.loads(MANIFEST.read_text(encoding="utf-8"))
        if not data.get("decoded_flag"):
            failures.append("manifest decoded_flag is null")
        print(f"manifest flag: {data.get('decoded_flag')}")

    if failures:
        print("FAIL")
        for item in failures:
            print(" -", item)
        return 1
    print("PASS")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
