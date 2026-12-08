"""把文本合成成频谱图上可见的音频信号。

原理：把音频看成一张「时间 × 频率」的图。

  - 图片的每一列 → 一小段时间（col_ms 毫秒）
  - 图片的每一行 → 一个频率（fmin..fmax 之间等距）
  - 某个位置的点亮了 → 在那一小段时间里叠加该频率的正弦波

所有亮点的正弦波相加，再对时间轴做轻微平滑（避免开关瞬态产生咔哒声），
就得到了频谱图上能显出字形的音频。
"""

from __future__ import annotations

import math
import struct
import wave

import numpy as np

import font


def text_to_signal(
    text: str,
    sample_rate: int = 44100,
    col_ms: float = 40.0,
    f_min: float = 2000.0,
    f_max: float = 6000.0,
    amplitude: float = 0.6,
    noise: float = 0.0,
    pad_rows: int = 1,
    pad_cols: int = 1,
) -> tuple[np.ndarray, dict]:
    """返回 (pcm 浮点数组, 元信息)。"""
    img = font.render(text, pad_rows=pad_rows, pad_cols=pad_cols)
    rows = len(img)
    cols = len(img[0])

    spc = int(round(sample_rate * col_ms / 1000.0))
    if spc < 16:
        raise ValueError("col_ms 太小，频谱图上会糊成一片")
    n = cols * spc

    # 行 0 是视觉顶部 → 对应最高频，这样频谱图上字是正的
    freqs = np.linspace(f_max, f_min, rows)

    mask = np.array([[1.0 if ch == "1" else 0.0 for ch in row] for row in img])

    # 逐行展开成随时间变化的幅度包络
    env = np.zeros((rows, n), dtype=np.float32)
    for r in range(rows):
        for c in range(cols):
            if mask[r, c]:
                env[r, c * spc:(c + 1) * spc] = 1.0

    # 平滑：4ms 的滑动平均足够去掉咔哒声，又不会把字形糊掉
    k = max(1, int(0.004 * sample_rate))
    kernel = np.ones(k, dtype=np.float32) / k
    for r in range(rows):
        if env[r].any():
            env[r] = np.convolve(env[r], kernel, mode="same")

    t = np.arange(n, dtype=np.float32) / sample_rate
    sig = np.zeros(n, dtype=np.float32)
    for r in range(rows):
        if env[r].any():
            sig += env[r] * np.sin(2.0 * math.pi * freqs[r] * t)

    peak = float(np.max(np.abs(sig))) or 1.0
    sig = sig / peak * amplitude

    if noise > 0:
        sig += np.random.default_rng(0).normal(0.0, noise, n).astype(np.float32)
        sig = np.clip(sig, -1.0, 1.0)

    meta = {
        "text": text,
        "rows": rows,
        "cols": cols,
        "samples_per_col": spc,
        "duration": n / sample_rate,
        "sample_rate": sample_rate,
        "col_ms": col_ms,
        "freqs": freqs.tolist(),
        "image": img,
    }
    return sig, meta


def write_wav(path: str, sig: np.ndarray, sample_rate: int) -> None:
    pcm = np.clip(sig, -1.0, 1.0)
    pcm = (pcm * 32767.0).astype("<i2")
    with wave.open(path, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(sample_rate)
        w.writeframes(pcm.tobytes())


def read_wav(path: str) -> tuple[np.ndarray, int]:
    with wave.open(path, "rb") as w:
        if w.getsampwidth() != 2:
            raise ValueError("只支持 16-bit PCM")
        sr = w.getframerate()
        raw = w.readframes(w.getnframes())
        ch = w.getnchannels()
    data = np.frombuffer(raw, dtype="<i2").astype(np.float32) / 32768.0
    if ch > 1:
        data = data.reshape(-1, ch).mean(axis=1)
    return data, sr


def wav_bytes(sig: np.ndarray, sample_rate: int) -> bytes:
    """在内存里生成 WAV 字节流，便于测试。"""
    pcm = np.clip(sig, -1.0, 1.0)
    pcm = (pcm * 32767.0).astype("<i2").tobytes()
    n = len(pcm)
    header = b"RIFF" + struct.pack("<I", 36 + n) + b"WAVE"
    fmt = b"fmt " + struct.pack("<IHHIIHH", 16, 1, 1, sample_rate, sample_rate * 2, 2, 16)
    data = b"data" + struct.pack("<I", n) + pcm
    return header + fmt + data
