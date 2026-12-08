"""频谱图可视化：终端 ASCII 预览 + PNG 输出。

用来验证「字在频谱图上到底看不看得清」，不依赖 matplotlib。
"""

from __future__ import annotations

import struct
import zlib
from pathlib import Path

import numpy as np

# 一条从暗到亮的经典频谱配色（近似 magma）
_RAMP_STOPS = [
    (0, 0, 10),
    (40, 11, 84),
    (101, 21, 110),
    (159, 42, 99),
    (212, 72, 66),
    (245, 125, 21),
    (250, 193, 39),
    (252, 255, 164),
]


def _build_ramp(stops=_RAMP_STOPS) -> np.ndarray:
    pts = np.array(stops, dtype=np.float32)
    xs = np.linspace(0, 1, len(pts))
    grid = np.linspace(0, 1, 256)
    return np.stack([np.interp(grid, xs, pts[:, i]) for i in range(3)], axis=1).astype(np.uint8)


RAMP = _build_ramp()


def stft_mag(sig: np.ndarray, sample_rate: int, nfft: int = 2048, hop: int | None = None) -> np.ndarray:
    """返回幅度谱，形状 (频点, 帧)。"""
    hop = hop or max(1, nfft // 16)
    if len(sig) < nfft:
        sig = np.pad(sig, (0, nfft - len(sig)))
    win = np.hanning(nfft).astype(np.float32)
    frames = 1 + (len(sig) - nfft) // hop
    idx = np.arange(nfft)[None, :] + hop * np.arange(frames)[:, None]
    spec = np.abs(np.fft.rfft(sig[idx] * win, axis=1)).T
    return spec


def band(mag: np.ndarray, sample_rate: int, nfft: int, f_lo: float, f_hi: float,
         pad: float = 0.0) -> np.ndarray:
    """裁出 [f_lo, f_hi] 频段，避免整段频谱把字形压扁。"""
    freqs = np.fft.rfftfreq(nfft, 1.0 / sample_rate)
    lo, hi = f_lo * (1 - pad), f_hi * (1 + pad)
    i0 = int(np.searchsorted(freqs, lo))
    i1 = int(np.searchsorted(freqs, hi))
    i0 = max(0, min(i0, len(freqs) - 1))
    i1 = max(i0 + 1, min(i1, len(freqs)))
    return mag[i0:i1]


def render_ascii(mag: np.ndarray, rows: int = 16, ramp: str = " .:-=+*#%@") -> str:
    """把幅度谱压成 ASCII 热力图，高频在上。"""
    bins, frames = mag.shape
    cols = max(1, frames)
    row_blocks = np.array_split(np.arange(bins), rows)
    col_blocks = np.array_split(np.arange(frames), cols)

    block = np.array(
        [[mag[np.ix_(rb, cb)].mean() for cb in col_blocks] for rb in row_blocks],
        dtype=np.float32,
    )
    block = block[::-1]  # 高频在上，低频在下

    m = np.log1p(block * 80.0)
    lo, hi = float(m.min()), float(m.max())
    m = (m - lo) / (hi - lo + 1e-9)

    lines = []
    for row in m:
        lines.append("".join(ramp[min(len(ramp) - 1, int(v * (len(ramp) - 1)))] for v in row))
    return "\n".join(lines)


def _chunk(tag: bytes, data: bytes) -> bytes:
    return (
        struct.pack(">I", len(data))
        + tag
        + data
        + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)
    )


def write_png(mag: np.ndarray, path: str | Path, gain: float = 80.0) -> None:
    """把幅度谱写成 PNG，低频在下、高频在上。"""
    m = np.log1p(mag * gain)
    m = m / (float(m.max()) or 1.0)
    idx = np.clip((m * 255).astype(np.int32), 0, 255)
    rgb = RAMP[idx][::-1]  # 垂直翻转
    h, w, _ = rgb.shape

    raw = b"".join(b"\x00" + rgb[y].tobytes() for y in range(h))
    png = b"\x89PNG\r\n\x1a\n"
    png += _chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 2, 0, 0, 0))
    png += _chunk(b"IDAT", zlib.compress(raw, 9))
    png += _chunk(b"IEND", b"")
    Path(path).write_bytes(png)
