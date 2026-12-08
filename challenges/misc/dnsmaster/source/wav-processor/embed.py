"""把字形叠加到真实音频的频谱里（真正的隐写，不是从零合成）。

做法和纯合成一致，只是幅度压到很低，并且挑音乐最响的片段叠加——
响的地方掩蔽效应最强，听起来更不容易察觉。
"""

from __future__ import annotations

import wave

import numpy as np

import synth


def _read_frames(path: str) -> tuple[np.ndarray, int]:
    with wave.open(path, "rb") as w:
        if w.getsampwidth() != 2:
            raise ValueError("载波需要 16-bit PCM wav")
        sr = w.getframerate()
        ch = w.getnchannels()
        raw = w.readframes(w.getnframes())
    data = np.frombuffer(raw, dtype="<i2").astype(np.float32) / 32768.0
    return data.reshape(-1, ch), sr


def _write_frames(path: str, data: np.ndarray, sr: int) -> None:
    ch = data.shape[1]
    pcm = (np.clip(data, -1.0, 1.0) * 32767.0).astype("<i2")
    with wave.open(path, "wb") as w:
        w.setnchannels(ch)
        w.setsampwidth(2)
        w.setframerate(sr)
        w.writeframes(pcm.tobytes())


def find_loudest_window(mono: np.ndarray, sr: int, length: int) -> int:
    """找 RMS 最高的一段，用作掩蔽。"""
    if length >= len(mono):
        return 0
    # 用累积和算滑动 RMS，避免逐窗循环
    csum = np.concatenate(([0.0], np.cumsum(mono.astype(np.float64) ** 2)))
    rms = (csum[length:] - csum[:-length]) / length
    return int(np.argmax(rms))


def embed(
    carrier_path: str,
    out_path: str,
    text: str,
    f_min: float = 17000.0,
    f_max: float = 21000.0,
    amplitude: float = 0.02,
    col_ms: float = 40.0,
    start_sec: float | None = None,
    channel: str = "all",
) -> dict:
    """把 text 叠加进 carrier，返回元信息。"""
    data, sr = _read_frames(carrier_path)

    sig, meta = synth.text_to_signal(
        text,
        sample_rate=sr,
        col_ms=col_ms,
        f_min=f_min,
        f_max=f_max,
        amplitude=amplitude,
    )

    length = len(sig)
    if length >= len(data):
        raise ValueError(f"载体太短：需要 {length / sr:.1f}s，只有 {len(data) / sr:.1f}s")

    if start_sec is None:
        mono = data.mean(axis=1)
        offset = find_loudest_window(mono, sr, length)
        meta["auto_masked"] = True
    else:
        offset = int(start_sec * sr)
        offset = max(0, min(offset, len(data) - length))
        meta["auto_masked"] = False

    if channel == "all":
        cols = slice(0, data.shape[1])
    else:
        cols = slice(int(channel), int(channel) + 1)

    segment = data[offset:offset + length, cols]
    data[offset:offset + length, cols] = np.clip(segment + sig[:, None], -1.0, 1.0)

    peak = float(np.max(np.abs(data)))
    if peak > 1.0:
        data /= peak  # 极端情况下整体归一，避免削波失真

    _write_frames(out_path, data, sr)

    meta["offset_samples"] = offset
    meta["start_sec"] = offset / sr
    meta["carrier"] = carrier_path
    meta["channels"] = data.shape[1]
    meta["glyph_peak"] = amplitude
    return meta
