"""Shared DSP helpers for the f0ur1erTr@n5 v2 challenge.

Morse watermark -> AM capture -> reference demodulation/decoding.
"""
from __future__ import annotations

import numpy as np
from scipy import signal

SR_TARGET = 22050
SR_CAPTURE = 48000
SEGMENT_SECONDS = 19.833
TARGET_SECONDS = 2 * SEGMENT_SECONDS
CAPTURE_SECONDS = 40.0

MORSE = {
    "A": ".-", "B": "-...", "C": "-.-.", "D": "-..", "E": ".",
    "F": "..-.", "G": "--.", "H": "....", "I": "..", "J": ".---",
    "K": "-.-", "L": ".-..", "M": "--", "N": "-.", "O": "---",
    "P": ".--.", "Q": "--.-", "R": ".-.", "S": "...", "T": "-",
    "U": "..-", "V": "...-", "W": ".--", "X": "-..-", "Y": "-.--",
    "Z": "--..",
    "0": "-----", "1": ".----", "2": "..---", "3": "...--", "4": "....-",
    "5": ".....", "6": "-....", "7": "--...", "8": "---..", "9": "----.",
}
MORSE_REVERSE = {v: k for k, v in MORSE.items()}


def butter_bandpass(x: np.ndarray, low: float, high: float, fs: float,
                    order: int = 4) -> np.ndarray:
    sos = signal.butter(order, [low, high], btype="bandpass", fs=fs, output="sos")
    return signal.sosfiltfilt(sos, x)


def butter_lowpass(x: np.ndarray, cutoff: float, fs: float,
                   order: int = 4) -> np.ndarray:
    sos = signal.butter(order, cutoff, btype="lowpass", fs=fs, output="sos")
    return signal.sosfiltfilt(sos, x)


def resample_audio(x: np.ndarray, fs_in: int, fs_out: int) -> np.ndarray:
    g = np.gcd(int(fs_in), int(fs_out))
    up = int(fs_out) // g
    down = int(fs_in) // g
    return signal.resample_poly(x, up, down)


def morse_timing(wpm: float) -> dict[str, float]:
    unit = 1.2 / wpm
    return {
        "unit": unit,
        "dot": unit,
        "dash": 3 * unit,
        "intra": unit,
        "char": 3 * unit,
        "word": 7 * unit,
    }


def morse_events(text: str, wpm: float) -> tuple[list[tuple[float, float]], float]:
    """Return (start_seconds, on_duration_seconds) events and total duration."""
    timing = morse_timing(wpm)
    unit = timing["unit"]
    events: list[tuple[float, float]] = []
    t = 0.0
    words = text.split(" ")
    for wi, word in enumerate(words):
        for ci, ch in enumerate(word):
            code = MORSE[ch.upper()]
            for ei, element in enumerate(code):
                duration = timing["dot"] if element == "." else timing["dash"]
                events.append((t, duration))
                t += duration
                if ei < len(code) - 1:
                    t += timing["intra"]
            if ci < len(word) - 1:
                t += timing["char"]
        if wi < len(words) - 1:
            t += timing["word"]
    return events, t


def add_morse(x: np.ndarray, sr: int, text: str, wpm: float, amp: float,
              freq: float, offsets: list[float], ramp_ms: float = 5.0) -> np.ndarray:
    events, _ = morse_events(text, wpm)
    ramp_n = max(1, int(round(ramp_ms * 1e-3 * sr)))
    out = x.copy()
    for offset in offsets:
        for start, duration in events:
            i0 = int(round((offset + start) * sr))
            n = int(round(duration * sr))
            if i0 < 0 or i0 + n > len(out):
                raise ValueError(
                    f"morse event outside target: offset={offset} start={start} dur={duration}"
                )
            t = np.arange(n) / sr
            env = np.ones(n)
            r = min(ramp_n, n // 2)
            if r > 0:
                env[:r] = 0.5 - 0.5 * np.cos(np.pi * np.arange(r) / r)
                env[-r:] = env[:r][::-1]
            out[i0:i0 + n] += amp * env * np.sin(2 * np.pi * freq * t)
    return out


def demodulate_am(s: np.ndarray, sr: int = SR_CAPTURE,
                  carrier_low: float = 7000.0, carrier_high: float = 17000.0,
                  audio_lowpass: float = 6000.0,
                  out_sr: int = SR_TARGET) -> np.ndarray:
    b = butter_bandpass(s, carrier_low, carrier_high, sr)
    env = np.abs(signal.hilbert(b))
    a = butter_lowpass(env, audio_lowpass, sr)
    a = resample_audio(a, sr, out_sr)
    a = a - np.mean(a)
    peak = np.max(np.abs(a))
    if peak > 0:
        a = a / peak
    return a


def _runs(mask: np.ndarray) -> list[tuple[bool, int, int]]:
    if len(mask) == 0:
        return []
    changes = np.flatnonzero(np.diff(mask.astype(np.int8)) != 0) + 1
    starts = np.r_[0, changes]
    ends = np.r_[changes, len(mask)]
    return [(bool(mask[s]), int(s), int(e - s)) for s, e in zip(starts, ends)]


def decode_morse(audio: np.ndarray, sr: int = SR_TARGET, freq: float = 4600.0,
                 band: float = 120.0) -> str:
    """Best-effort Morse decoder for a narrow-band on/off watermark."""
    b = butter_bandpass(audio, freq - band, freq + band, sr)
    env = np.abs(signal.hilbert(b))
    win = max(1, int(round(0.005 * sr)))
    env = np.convolve(env, np.ones(win) / win, mode="same")

    high = np.median(env[env >= np.percentile(env, 90)])
    low = np.median(env[env <= np.percentile(env, 50)])
    threshold = (high + low) / 2.0
    on = env > threshold

    runs = _runs(on)
    on_durations = [d for v, s, d in runs if v and d > 0]
    if not on_durations:
        return ""
    # The shortest third of the on-runs approximates the dot length.
    ordered = sorted(on_durations)
    unit = float(np.median(ordered[: max(1, len(ordered) // 3)]))
    if unit <= 0:
        return ""

    symbols: list[str] = []
    current: list[str] = []
    text: list[str] = []
    for is_on, _, duration in runs:
        if is_on:
            current.append("." if duration < 2.0 * unit else "-")
            continue
        # gap
        if duration > 5.5 * unit:
            if current:
                text.append(MORSE_REVERSE.get("".join(current), "?"))
                current = []
            text.append(" ")
        elif duration > 2.5 * unit:
            if current:
                text.append(MORSE_REVERSE.get("".join(current), "?"))
                current = []
    if current:
        text.append(MORSE_REVERSE.get("".join(current), "?"))

    decoded = "".join(text)
    return " ".join(decoded.split())


def save_spectrogram(x: np.ndarray, sr: int, path: str, title: str,
                     fmax: float = 6000.0) -> None:
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt

    f, t, sxx = signal.spectrogram(x, fs=sr, window="hann", nperseg=1024,
                                   noverlap=768, mode="magnitude")
    db = 20.0 * np.log10(sxx + 1e-12)
    fig, ax = plt.subplots(figsize=(14, 5))
    ax.pcolormesh(t, f, db, shading="auto", cmap="magma",
                  vmin=np.percentile(db, 20), vmax=np.percentile(db, 99.5))
    ax.set_ylim(0, fmax)
    ax.set_xlabel("time (s)")
    ax.set_ylabel("frequency (Hz)")
    ax.set_title(title)
    fig.tight_layout()
    fig.savefig(path, dpi=130)
    plt.close(fig)
