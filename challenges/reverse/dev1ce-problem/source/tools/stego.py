"""隐写算法：Alpha-LSB（图片）与 16 音调（音频）。

单点实现，供 embed_stego.py / solve.py / verify.py 共用，保证"出题即题解"。
"""

from __future__ import annotations

import wave
from pathlib import Path

import numpy as np
from PIL import Image

# ---- 图片：Alpha 最低位 --------------------------------------------------

ALPHA_MIN = 128          # 星体像素判定阈值
BITS_PER_BYTE = 8


def star_pixels(img: Image.Image) -> list[tuple[int, int]]:
    """星体像素坐标，行优先（y 升序，同 y 内 x 升序）。"""
    px = img.load()
    return [(x, y) for y in range(img.height) for x in range(img.width) if px[x, y][3] >= ALPHA_MIN]


def embed_alpha_lsb(img: Image.Image, payload: bytes) -> Image.Image:
    img = img.convert("RGBA").copy()
    px = img.load()
    coords = star_pixels(img)
    need = len(payload) * BITS_PER_BYTE
    if len(coords) < need:
        raise ValueError(f"星体像素不足：{len(coords)} < {need}")
    bits: list[int] = []
    for byte in payload:
        for k in range(7, -1, -1):        # MSB first
            bits.append((byte >> k) & 1)
    for (x, y), bit in zip(coords, bits):
        r, g, b, a = px[x, y]
        px[x, y] = (r, g, b, (a & 0xFE) | bit)
    return img


def extract_alpha_lsb(img: Image.Image, nbytes: int = 8) -> bytes:
    img = img.convert("RGBA")
    px = img.load()
    coords = star_pixels(img)[: nbytes * BITS_PER_BYTE]
    out = bytearray()
    for i in range(nbytes):
        val = 0
        for j in range(BITS_PER_BYTE):
            val = (val << 1) | (px[coords[i * BITS_PER_BYTE + j]][3] & 1)
        out.append(val)
    return bytes(out)


# ---- 音频：16 音调 -------------------------------------------------------

SR = 44100
NOTE_START = 0.6
NOTE_STEP = 0.30
NOTE_LEN = 0.26
NOTE_AMP = 0.20
HARMONIC = 0.18

# 半字节 0..F → 频率（等律 A4=440）
TONES: dict[str, float] = {
    "0": 261.63, "1": 277.18, "2": 293.66, "3": 311.13,
    "4": 329.63, "5": 349.23, "6": 369.99, "7": 392.00,
    "8": 415.30, "9": 440.00, "a": 466.16, "b": 493.88,
    "c": 523.25, "d": 554.37, "e": 587.33, "f": 622.25,
}
FREQ_TOKENS = sorted(((f, tok) for tok, f in TONES.items()))


def read_wav(path: Path) -> tuple[np.ndarray, int]:
    with wave.open(str(path), "rb") as wf:
        if wf.getnchannels() != 1 or wf.getsampwidth() != 2:
            raise ValueError("仅支持 16-bit 单声道 WAV")
        sr = wf.getframerate()
        raw = wf.readframes(wf.getnframes())
    return np.frombuffer(raw, dtype="<i2").astype(np.float64) / 32768.0, sr


def write_wav(path: Path, samples: np.ndarray, sr: int) -> None:
    pcm = (np.clip(samples, -1.0, 1.0) * 32767.0).astype("<i2")
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes(pcm.tobytes())


def embed_tones(samples: np.ndarray, hex16: str, sr: int = SR) -> np.ndarray:
    if len(hex16) != 16:
        raise ValueError("音调通道需要 16 个十六进制字符")
    out = samples.copy()
    for i, tok in enumerate(hex16.lower()):
        if tok not in TONES:
            raise ValueError(f"非法半字节：{tok!r}")
        freq = TONES[tok]
        start = NOTE_START + i * NOTE_STEP
        n = int(round(NOTE_LEN * sr))
        i0 = int(round(start * sr))
        if i0 + n > out.size:
            raise ValueError("音频过短，容纳不下 16 个音符")
        t = np.arange(n) / sr
        env = np.ones(n)
        a = max(1, int(0.010 * sr))
        r = max(1, int(0.050 * sr))
        env[:a] = np.linspace(0.0, 1.0, a)
        env[-r:] = np.linspace(1.0, 0.0, r)
        wave_ = NOTE_AMP * (np.sin(2 * np.pi * freq * t) + HARMONIC * np.sin(4 * np.pi * freq * t))
        out[i0:i0 + n] += wave_ * env
    return out


def peak_frequency(samples: np.ndarray, sr: int = SR) -> float:
    n = samples.size
    win = np.hanning(n)
    spec = np.abs(np.fft.rfft(samples * win))
    freqs = np.fft.rfftfreq(n, 1.0 / sr)
    lo, hi = 240.0, 660.0          # 与 110/220 Hz 底噪分离
    idx = np.where((freqs >= lo) & (freqs <= hi))[0]
    return float(freqs[idx[np.argmax(spec[idx])]])


def extract_tones(samples: np.ndarray, sr: int = SR) -> str:
    out = []
    for i in range(16):
        center = NOTE_START + i * NOTE_STEP + NOTE_STEP / 2
        half = 0.06
        i0 = int(round((center - half) * sr))
        i1 = int(round((center + half) * sr))
        f = peak_frequency(samples[i0:i1], sr)
        tok = min(FREQ_TOKENS, key=lambda p: abs(p[0] - f))[1]
        err = abs(dict((t, fr) for fr, t in FREQ_TOKENS)[tok] - f)
        if err > 30.0:
            raise ValueError(f"第 {i} 个音符频率 {f:.1f} Hz 偏离映射表 {err:.1f} Hz")
        out.append(tok)
    return "".join(out)
