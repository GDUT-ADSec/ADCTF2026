"""挖空式频谱隐写：把字形从真实音频里「抠」出来。

和叠加式的区别：
  - 叠加式：在空闲频段加正弦波，字是亮的
  - 挖空式：把字所在时频单元的能量压掉，字是暗的（洞）

挖空能直接作用在音乐能量最强的频段，对比度天然更好，也不受
"某段频率是否空闲"的限制。
"""

from __future__ import annotations

import numpy as np

import font
import synth


def _stft(x: np.ndarray, nfft: int, hop: int, win: np.ndarray) -> np.ndarray:
    frames = 1 + (len(x) - nfft) // hop
    idx = np.arange(nfft)[None, :] + hop * np.arange(frames)[:, None]
    return np.fft.rfft(x[idx] * win, axis=1)


def _istft(S: np.ndarray, nfft: int, hop: int, win: np.ndarray, length: int) -> np.ndarray:
    frames = S.shape[0]
    total = nfft + hop * (frames - 1)
    out = np.zeros(total, dtype=np.float64)
    wsum = np.zeros(total, dtype=np.float64)
    for i in range(frames):
        seg = np.fft.irfft(S[i], nfft) * win
        s = i * hop
        out[s:s + nfft] += seg
        wsum[s:s + nfft] += win ** 2
    out /= np.maximum(wsum, 1e-9)
    return out[:length]


def carve(
    carrier_path: str,
    out_path: str,
    text: str,
    f_min: float = 2000.0,
    f_max: float = 6000.0,
    col_ms: float = 40.0,
    depth: float = 0.02,
    start_sec: float | None = None,
    nfft: int = 2048,
    hop: int | None = None,
    smooth: int = 3,
) -> dict:
    """把 text 从 carrier 的频谱里挖掉，写到 out_path。"""
    x, sr = synth.read_wav(carrier_path)

    img = font.render(text)
    rows, cols = len(img), len(img[0])
    spc = int(round(sr * col_ms / 1000.0))

    length = cols * spc
    if length >= len(x):
        raise ValueError(f"载体太短：需要 {length / sr:.1f}s，只有 {len(x) / sr:.1f}s")

    if start_sec is None:
        offset = _loudest(x, length)
        auto = True
    else:
        offset = max(0, min(int(start_sec * sr), len(x) - length))
        auto = False

    hop = hop or nfft // 4
    win = np.hanning(nfft).astype(np.float64)

    # 对整段（含前后余量）做 STFT，避免边界效应
    pad = nfft
    seg = x[max(0, offset - pad): offset + length + pad].astype(np.float64)
    seg_off = offset - max(0, offset - pad)

    S = _stft(seg, nfft, hop, win)
    freqs = np.fft.rfftfreq(nfft, 1.0 / sr)

    # 每个文本行 → 一段频点
    edges = np.linspace(f_max, f_min, rows + 1)
    row_bins: list[np.ndarray] = []
    for r in range(rows):
        lo, hi = min(edges[r], edges[r + 1]), max(edges[r], edges[r + 1])
        row_bins.append(np.where((freqs >= lo) & (freqs < hi))[0])

    gain = np.ones(S.shape, dtype=np.float64)
    frames = S.shape[0]

    for f in range(frames):
        t = f * hop - seg_off
        if t < 0 or t >= length:
            continue
        c = t // spc
        if c >= cols:
            continue
        for r in range(rows):
            if img[r][c] == "1":
                gain[f, row_bins[r]] = depth

    # 时间方向轻微平滑，避免开关瞬态变成咔哒声
    if smooth > 1:
        k = np.ones(smooth) / smooth
        for b in range(gain.shape[1]):
            gain[:, b] = np.convolve(gain[:, b], k, mode="same")

    seg2 = _istft(S * gain, nfft, hop, win, len(seg))

    out = x.copy()
    s0 = max(0, offset - pad)
    out[s0:s0 + len(seg2)] = np.clip(seg2, -1.0, 1.0)

    synth.write_wav(out_path, out, sr)

    return {
        "text": text,
        "rows": rows,
        "cols": cols,
        "samples_per_col": spc,
        "duration": length / sr,
        "sample_rate": sr,
        "col_ms": col_ms,
        "start_sec": offset / sr,
        "offset_samples": offset,
        "auto_masked": auto,
        "freqs": np.linspace(f_max, f_min, rows).tolist(),
        "depth": depth,
    }


def _loudest(x: np.ndarray, length: int) -> int:
    csum = np.concatenate(([0.0], np.cumsum(x.astype(np.float64) ** 2)))
    rms = (csum[length:] - csum[:-length]) / length
    return int(np.argmax(rms))
