#!/usr/bin/env python3
"""Build the f0ur1erTr@n5 v2 challenge artifacts.

Produces:
  build/target_segment.wav   (internal, watermarked)
  build/target_segment.ogg   (internal, OGG compatibility check)
  build/spectrogram_target.png
  build/spectrogram_capture.png
  dist/capture.wav           (the only public attachment)
  build/manifest.json
  build/report.txt
"""
from __future__ import annotations

import argparse
import hashlib
import json
import sys
from pathlib import Path

import numpy as np

_VENDOR = Path(__file__).resolve().parent / "vendor" / "soundfile_pkg"
if _VENDOR.exists():
    sys.path.insert(0, str(_VENDOR))

try:
    import soundfile as sf
except ImportError as exc:  # pragma: no cover
    raise SystemExit(
        "soundfile is required to read/write OGG. Install it with "
        "`pip install -r requirements.txt`, or pass a decoded WAV with --source."
    ) from exc

from dsp import (
    CAPTURE_SECONDS,
    SEGMENT_SECONDS,
    SR_CAPTURE,
    SR_TARGET,
    add_morse,
    demodulate_am,
    decode_morse,
    morse_events,
    resample_audio,
    save_spectrogram,
)

MESSAGE = "DFH1 7R4NSF0RM1NG"
FLAG = "flag{DFH1-7R4NSF0RM1NG}"
WPM = 20.0
WATERMARK_HZ = 4600.0
WATERMARK_AMP = 0.2
REPEAT_OFFSETS = [0.0, 13.0, 26.0]
CARRIER_HZ = 12200.0
MOD_INDEX = 0.8
SNR_DB = 20.0
TARGET_PEAK = 0.75
FADE_DEPTH = 0.2
FADE_HZ = 0.5
SEED = 20261107


def add_wav_info(path: Path, comment: str) -> None:
    """Insert a minimal LIST/INFO ICMT chunk into a PCM WAV."""
    data = path.read_bytes()
    if data[:4] != b"RIFF" or data[8:12] != b"WAVE":
        return
    pos = 12
    while pos + 8 <= len(data):
        chunk_id = data[pos:pos + 4]
        size = int.from_bytes(data[pos + 4:pos + 8], "little")
        if chunk_id == b"data":
            break
        pos += 8 + size + (size & 1)
    else:
        return

    payload = b"ICMT" + (len(comment.encode()) + 1).to_bytes(4, "little")
    payload += comment.encode() + b"\0"
    if len(payload) & 1:
        payload += b"\0"
    list_chunk = b"LIST" + (4 + len(payload)).to_bytes(4, "little") + b"INFO" + payload
    if len(list_chunk) & 1:
        list_chunk += b"\0"

    out = data[:pos] + list_chunk + data[pos:]
    out = out[:4] + (len(out) - 8).to_bytes(4, "little") + out[8:]
    path.write_bytes(out)


def sha256(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def read_source(path: Path) -> tuple[np.ndarray, int]:
    if path.suffix.lower() == ".wav":
        data, sr = sf.read(path, dtype="float32")
    else:
        data, sr = sf.read(path, dtype="float32")
    if data.ndim > 1:
        data = data.mean(axis=1)
    data = np.asarray(data, dtype=np.float64)
    if sr != SR_TARGET:
        data = resample_audio(data, sr, SR_TARGET)
    return data, SR_TARGET


def build_target(source: np.ndarray, amp: float = WATERMARK_AMP,
                 target_peak: float = TARGET_PEAK) -> tuple[np.ndarray, np.ndarray, float]:
    seg_len = int(round(SEGMENT_SECONDS * SR_TARGET))
    seg = source[:seg_len].copy()
    if len(seg) < seg_len:
        seg = np.pad(seg, (0, seg_len - len(seg)))
    seg = seg - np.mean(seg)
    peak = np.max(np.abs(seg))
    if peak == 0:
        raise ValueError("source segment is silent")
    seg = seg / peak * target_peak

    target = np.concatenate([seg, seg])
    _, message_duration = morse_events(MESSAGE, WPM)
    if message_duration > 12.8:
        raise ValueError(f"Morse message is {message_duration:.2f}s, exceeds 13s cycle")
    for offset in REPEAT_OFFSETS:
        if offset + message_duration > len(target) / SR_TARGET:
            raise ValueError("Morse repeat exceeds target duration")
    target = add_morse(
        target, SR_TARGET, MESSAGE, WPM, amp, WATERMARK_HZ,
        REPEAT_OFFSETS,
    )
    target = np.clip(target, -0.99, 0.99)
    return seg, target, message_duration


def write_ogg_compat(target: np.ndarray, ogg_path: Path) -> tuple[np.ndarray, float]:
    # libsndfile's Vorbis encoder can overflow the stack when a long array is
    # written in one call; chunked writes are stable.
    with sf.SoundFile(
        ogg_path, "w", samplerate=SR_TARGET, channels=1,
        format="OGG", subtype="VORBIS", compression_level=0.4,
    ) as f:
        for i in range(0, len(target), 8192):
            f.write(target[i:i + 8192])
    decoded, sr = sf.read(ogg_path, dtype="float32")
    if decoded.ndim > 1:
        decoded = decoded.mean(axis=1)
    if sr != SR_TARGET:
        decoded = resample_audio(decoded, sr, SR_TARGET)
    return np.asarray(decoded, dtype=np.float64), sr


def build_capture(target: np.ndarray, rng: np.random.Generator,
                  snr_db: float = SNR_DB) -> tuple[np.ndarray, dict]:
    m = resample_audio(target, SR_TARGET, SR_CAPTURE)
    n = int(round(CAPTURE_SECONDS * SR_CAPTURE))
    if len(m) < n:
        m = np.pad(m, (0, n - len(m)))
    else:
        m = m[:n]
    peak = np.max(np.abs(m))
    if peak > 0:
        m = m / peak

    t = np.arange(n) / SR_CAPTURE
    carrier = np.cos(2 * np.pi * CARRIER_HZ * t)
    s = (1.0 + MOD_INDEX * m) * carrier
    s = s / np.max(np.abs(s)) * 0.8

    rms = float(np.sqrt(np.mean(s * s)))
    sigma = rms / (10.0 ** (snr_db / 20.0))
    noise = rng.normal(0.0, sigma, size=n)
    s = s + noise

    fading = 1.0 + FADE_DEPTH * np.sin(2 * np.pi * FADE_HZ * t + 0.7)
    s = s * fading

    pre_peak = float(np.max(np.abs(s)))
    clipped = int(np.sum(np.abs(s) >= 0.98))
    s = np.clip(s, -0.98, 0.98)

    spec = np.fft.rfft(s)
    freqs = np.fft.rfftfreq(n, 1.0 / SR_CAPTURE)
    band = (freqs > 11000) & (freqs < 13500)
    carrier_bin = int(np.argmax(np.abs(spec[band])))
    carrier_peak_hz = float(freqs[band][carrier_bin])
    noise_floor = float(np.median(np.abs(spec[band])))
    carrier_db = 20.0 * np.log10(
        (np.abs(spec[band][carrier_bin]) + 1e-12) / (noise_floor + 1e-12)
    )

    metrics = {
        "peak_before_clip": pre_peak,
        "clipped_samples": clipped,
        "clipped_fraction": clipped / n,
        "carrier_peak_hz": carrier_peak_hz,
        "carrier_db_above_band_median": float(carrier_db),
        "wideband_snr_db": snr_db,
    }
    return s.astype(np.float32), metrics


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--source", default="Dongfanghong-1.ogg")
    ap.add_argument("--out-dir", default="dist")
    ap.add_argument("--build-dir", default="build")
    ap.add_argument("--amp", type=float, default=WATERMARK_AMP)
    ap.add_argument("--snr", type=float, default=SNR_DB)
    args = ap.parse_args()

    source_path = Path(args.source)
    out_dir = Path(args.out_dir)
    build_dir = Path(args.build_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    build_dir.mkdir(parents=True, exist_ok=True)

    rng = np.random.default_rng(SEED)
    source, sr = read_source(source_path)
    seg, target, message_duration = build_target(source, amp=args.amp)

    target_wav = build_dir / "target_segment.wav"
    target_ogg = build_dir / "target_segment.ogg"
    sf.write(target_wav, target, SR_TARGET, subtype="PCM_16")
    decoded, _ = write_ogg_compat(target, target_ogg)

    save_spectrogram(target, SR_TARGET, str(build_dir / "spectrogram_target.png"),
                     "target: 0-19.833s twice + 4.6 kHz Morse")
    save_spectrogram(decoded, SR_TARGET, str(build_dir / "spectrogram_target_ogg.png"),
                     "target after OGG encode/decode")

    capture, cap_metrics = build_capture(decoded, rng, snr_db=args.snr)
    capture_path = out_dir / "capture.wav"
    sf.write(capture_path, capture, SR_CAPTURE, subtype="PCM_16")
    add_wav_info(capture_path, "20.009MHz downconverted; 48kHz; AM; archive copy")

    recovered = demodulate_am(capture, SR_CAPTURE)
    text = decode_morse(recovered, SR_TARGET)
    save_spectrogram(recovered, SR_TARGET, str(build_dir / "spectrogram_capture.png"),
                     "reference demodulation of capture.wav")

    report = {
        "source": str(source_path),
        "source_sr": sr,
        "target_wav": str(target_wav),
        "target_ogg": str(target_ogg),
        "capture": str(capture_path),
        "segment_seconds": SEGMENT_SECONDS,
        "target_seconds": len(target) / SR_TARGET,
        "message": MESSAGE,
        "flag": FLAG,
        "wpm": WPM,
        "message_duration_s": message_duration,
        "repeat_offsets_s": REPEAT_OFFSETS,
        "watermark_hz": WATERMARK_HZ,
        "watermark_amp": args.amp,
        "carrier_hz": CARRIER_HZ,
        "mod_index": MOD_INDEX,
        "snr_db": args.snr,
        "seed": SEED,
        "capture_metrics": cap_metrics,
        "decoded_text": text,
        "decoded_flag": FLAG if FLAG[5:-1] in text.replace(" ", "-") else None,
        "sha256": {
            "capture": sha256(capture_path),
            "target_wav": sha256(target_wav),
            "target_ogg": sha256(target_ogg),
        },
    }
    (build_dir / "manifest.json").write_text(
        json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8"
    )

    lines = [
        f"capture={capture_path} ({capture_path.stat().st_size/1e6:.2f} MB)",
        f"target={len(target)/SR_TARGET:.3f}s, message={message_duration:.2f}s",
        f"carrier={cap_metrics['carrier_peak_hz']:.1f} Hz, "
        f"peak={cap_metrics['peak_before_clip']:.3f}, "
        f"clipped={cap_metrics['clipped_fraction']*100:.2f}%",
        f"decoded_text={text!r}",
        f"flag_ok={report['decoded_flag'] is not None}",
    ]
    (build_dir / "report.txt").write_text("\n".join(lines) + "\n", encoding="utf-8")
    print("\n".join(lines))
    if report["decoded_flag"] is None:
        print("WARNING: reference decoder did not recover the full flag text.")
        return 2
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
