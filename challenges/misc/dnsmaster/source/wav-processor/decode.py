"""从 WAV 里把点阵反解出来，用来验证频谱图确实可读。

不依赖任何图像工具：对每个时间列，在文本用到的那些频点上算 DFT 幅度，
超过阈值的判定为亮点，拼回 9×31 的位图。
"""

from __future__ import annotations

import math

import numpy as np


def column_magnitudes(sig: np.ndarray, sr: int, freqs: list[float], spc: int, cols: int) -> np.ndarray:
    """返回 (行, 列) 的幅度矩阵。"""
    rows = len(freqs)
    mag = np.zeros((rows, cols), dtype=np.float64)
    for c in range(cols):
        seg = sig[c * spc:(c + 1) * spc]
        if len(seg) < 8:
            continue
        t = np.arange(len(seg), dtype=np.float64)
        win = np.hanning(len(seg))
        segw = seg * win
        for r, f in enumerate(freqs):
            w = 2.0 * math.pi * f / sr
            # 直接算该频点的复幅度
            mag[r, c] = abs(np.dot(segw, np.exp(-1j * w * t)))
    return mag


def recover(sig: np.ndarray, sr: int, freqs: list[float], spc: int, cols: int,
            thresh: float = 0.35) -> np.ndarray:
    mag = column_magnitudes(sig, sr, freqs, spc, cols)
    peak = float(mag.max()) or 1.0
    return (mag / peak) > thresh


def render_bitmap(bitmap: np.ndarray, on: str = "█", off: str = "·") -> str:
    return "\n".join("".join(on if v else off for v in row) for row in bitmap)
