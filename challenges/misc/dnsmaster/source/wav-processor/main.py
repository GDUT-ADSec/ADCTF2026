"""把文本画进 WAV 的频谱图里。

用法：
    uv run main.py "13378"                       # 生成 hint.wav
    uv run main.py "13378" --verify              # 额外打印 ASCII 频谱图
    uv run main.py "13378" --png spec.png        # 额外导出频谱图 PNG
    uv run main.py --inspect hint.wav --verify   # 检查已有 WAV
"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

import carve
import embed
import synth
import viz


def _print_meta(meta: dict, out: str, size: int) -> None:
    print(f"[✓] {out}  {size:,} 字节")
    print(f"    文本     : {meta['text']!r}")
    print(f"    点阵     : {meta['cols']} 列 × {meta['rows']} 行")
    print(f"    时长     : {meta['duration']:.2f} s @ {meta['sample_rate']} Hz")
    print(f"    每列     : {meta['col_ms']} ms ({meta['samples_per_col']} 采样)")
    freqs = meta["freqs"]
    print(f"    频率     : {freqs[-1]:.0f} ~ {freqs[0]:.0f} Hz，步进 {freqs[0] - freqs[1]:.0f} Hz")


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(
        description="把文本合成成频谱图上可见的 WAV",
        formatter_class=argparse.RawDescriptionHelpFormatter,
    )
    ap.add_argument("text", nargs="?", help="要画进频谱图的文本（A-Z 0-9 - . : 空格）")
    ap.add_argument("-o", "--output", default="hint.wav", help="输出 WAV 路径")
    ap.add_argument("--png", help="额外导出频谱图 PNG")
    ap.add_argument("--verify", action="store_true", help="在终端打印 ASCII 频谱图")
    ap.add_argument("--inspect", metavar="WAV", help="改为检查已有 WAV 文件")

    ap.add_argument("--sr", type=int, default=44100, help="采样率（默认 44100）")
    ap.add_argument("--col-ms", type=float, default=40.0, help="每列时长 ms（默认 40）")
    ap.add_argument("--fmin", type=float, default=2000.0, help="最低频（默认 2000）")
    ap.add_argument("--fmax", type=float, default=6000.0, help="最高频（默认 6000）")
    ap.add_argument("--amp", type=float, default=0.6, help="幅度（默认 0.6）")
    ap.add_argument("--noise", type=float, default=0.0, help="本底噪声强度（默认 0）")
    ap.add_argument("--nfft", type=int, default=2048, help="STFT 窗长（默认 2048）")
    ap.add_argument("--carrier", help="叠加到这个 wav 里（不给则从零合成）")
    ap.add_argument("--carve", action="store_true", help="挖空模式：把字从音频里抠掉（需要 --carrier）")
    ap.add_argument("--depth", type=float, default=0.02, help="挖空后残留比例（默认 0.02，越小洞越深）")
    ap.add_argument("--start", type=float, default=None, help="叠加起点秒数（默认自动挑最响片段）")
    ap.add_argument("--channel", default="all", help="叠加声道：all / 0 / 1")

    args = ap.parse_args(argv)

    if args.inspect:
        sig, sr = synth.read_wav(args.inspect)
        mag = viz.stft_mag(sig, sr, nfft=args.nfft)
        mag = viz.band(mag, sr, args.nfft, args.fmin, args.fmax)
        if args.verify or not args.png:
            print(viz.render_ascii(mag, rows=12))
        if args.png:
            viz.write_png(mag, args.png)
            print(f"[✓] 频谱图 -> {args.png}")
        return 0

    if not args.text:
        ap.error("需要文本，或用 --inspect 检查已有 WAV")

    if args.carve:
        if not args.carrier:
            print("[!] --carve 需要同时给 --carrier", file=sys.stderr)
            return 1
        if not Path(args.carrier).is_file():
            print(f"[!] 载体不存在：{args.carrier}", file=sys.stderr)
            return 1
        try:
            meta = carve.carve(
                args.carrier, args.output, args.text,
                f_min=args.fmin, f_max=args.fmax,
                col_ms=args.col_ms, depth=args.depth,
                start_sec=args.start, nfft=args.nfft,
            )
        except ValueError as exc:
            print(f"[!] {exc}", file=sys.stderr)
            return 1

        print(f"[✓] {args.output}  {Path(args.output).stat().st_size:,} 字节")
        print(f"    方式     : 挖空（频谱图上是暗字）")
        print(f"    载体     : {args.carrier}（{meta['sample_rate']} Hz）")
        print(f"    挖空位置 : {meta['start_sec']:.2f} s"
              f"{'（自动挑最响片段）' if meta['auto_masked'] else ''}")
        print(f"    字形     : {meta['cols']} 列 × {meta['rows']} 行，持续 {meta['duration']:.2f} s")
        print(f"    频段     : {args.fmin:.0f} ~ {args.fmax:.0f} Hz")
        print(f"    挖空深度 : {meta['depth']}")

        whole, sr = synth.read_wav(args.output)
        s0 = meta["offset_samples"]
        seg = whole[s0:s0 + int(round(meta["cols"] * meta["samples_per_col"]))]
    elif args.carrier:
        if not Path(args.carrier).is_file():
            print(f"[!] 载体不存在：{args.carrier}", file=sys.stderr)
            return 1
        try:
            meta = embed.embed(
                args.carrier, args.output, args.text,
                f_min=args.fmin, f_max=args.fmax,
                amplitude=args.amp, col_ms=args.col_ms,
                start_sec=args.start, channel=args.channel,
            )
        except ValueError as exc:
            print(f"[!] {exc}", file=sys.stderr)
            return 1

        print(f"[✓] {args.output}  {Path(args.output).stat().st_size:,} 字节")
        print(f"    载体     : {args.carrier}（{meta['channels']} 声道）")
        print(f"    叠加位置 : {meta['start_sec']:.2f} s"
              f"{'（自动挑最响片段做掩蔽）' if meta['auto_masked'] else ''}")
        print(f"    字形     : {meta['cols']} 列 × {meta['rows']} 行，持续 {meta['duration']:.2f} s")
        print(f"    频段     : {args.fmin:.0f} ~ {args.fmax:.0f} Hz")
        print(f"    字形幅度 : {meta['glyph_peak']:.4f}")

        whole, sr = synth.read_wav(args.output)
        s0 = meta["offset_samples"]
        seg = whole[s0:s0 + int(round(meta["cols"] * meta["samples_per_col"]))]
    else:
        try:
            seg, meta = synth.text_to_signal(
                args.text,
                sample_rate=args.sr,
                col_ms=args.col_ms,
                f_min=args.fmin,
                f_max=args.fmax,
                amplitude=args.amp,
                noise=args.noise,
            )
        except ValueError as exc:
            print(f"[!] {exc}", file=sys.stderr)
            return 1
        synth.write_wav(args.output, seg, args.sr)
        sr = args.sr
        _print_meta(meta, args.output, Path(args.output).stat().st_size)

    PREVIEW_NFFT = 2048
    mag = viz.stft_mag(seg, sr, nfft=PREVIEW_NFFT)
    mag = viz.band(mag, sr, PREVIEW_NFFT, args.fmin, args.fmax)
    if args.verify:
        print()
        print(viz.render_ascii(mag, rows=meta["rows"]))
    if args.png:
        viz.write_png(mag, args.png)
        print(f"[✓] 频谱图 -> {args.png}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
