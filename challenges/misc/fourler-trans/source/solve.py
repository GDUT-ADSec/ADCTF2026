#!/usr/bin/env python3
"""Reference solver for the f0ur1erTr@n5 v2 capture.

Usage:
  python solve.py dist/capture.wav
  python solve.py dist/capture.wav --plot build/solve_spectrogram.png
"""
from __future__ import annotations

import argparse
import sys
from pathlib import Path

import numpy as np

_VENDOR = Path(__file__).resolve().parent / "vendor" / "soundfile_pkg"
if _VENDOR.exists():
    sys.path.insert(0, str(_VENDOR))

try:
    import soundfile as sf
except ImportError as exc:  # pragma: no cover
    raise SystemExit("soundfile is required: pip install -r requirements.txt") from exc

from dsp import SR_CAPTURE, SR_TARGET, decode_morse, demodulate_am, save_spectrogram


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("capture", nargs="?", default="dist/capture.wav")
    ap.add_argument("--plot", default=None)
    ap.add_argument("--expected", default="DFH1 7R4NSF0RM1NG")
    args = ap.parse_args()

    s, sr = sf.read(args.capture, dtype="float32")
    if s.ndim > 1:
        s = s.mean(axis=1)
    if sr != SR_CAPTURE:
        raise SystemExit(f"expected {SR_CAPTURE} Hz capture, got {sr}")

    audio = demodulate_am(s, sr)
    if args.plot:
        Path(args.plot).parent.mkdir(parents=True, exist_ok=True)
        save_spectrogram(audio, SR_TARGET, args.plot,
                         "recovered audio (reference demodulation)")

    text = decode_morse(audio, SR_TARGET)
    tokens = text.split()
    message = " ".join(tokens[:2]) if len(tokens) >= 2 else text
    print(f"decoded: {text!r}")
    print(f"flag:    flag{{{message.replace(' ', '-')}}}")
    if args.expected:
        ok = args.expected.upper() in text.upper()
        print(f"expected: {args.expected!r} -> {ok}")
        return 0 if ok else 2
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
