#!/usr/bin/env python3
"""Build Ai-Chan avatar assets from the expression sheet.

Two renderings, both derived from the same two-tone matte:

  * ``<state>.png``      duotone hologram (alpha, 2x) - the side-panel avatar
  * ``<state>-dots.svg`` dot-matrix variant - degraded / offline states

The art is light-on-white, so the matte is simply "luminance below the mid
threshold keeps alpha": the card background disappears by itself and no
background flood fill is needed.

Usage:
    python scripts/build_avatars.py --source sheet.png \
        --out app/static/avatars --states idle confused --dots
"""
from __future__ import annotations

import argparse
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

# name -> (left, top, right, bottom) in source pixels, label bar excluded
CROPS: dict[str, tuple[int, int, int, int]] = {
    # row 1
    "happy": (796, 64, 986, 274),
    "helpful": (1022, 64, 1207, 274),
    "kind": (1244, 64, 1427, 274),
    "observing": (1465, 64, 1636, 274),
    # row 2
    "cautious": (796, 342, 986, 552),
    "alert": (1022, 342, 1207, 552),
    "annoyed": (1244, 342, 1427, 552),
    "thinking": (1465, 342, 1636, 552),
    # row 3
    "confused": (796, 612, 958, 816),
    "idle": (992, 612, 1131, 816),
    "disconnected": (1162, 612, 1301, 816),
    "lifeless": (1331, 612, 1472, 816),
    "apologetic": (1505, 612, 1641, 816),
}

INK = (127, 243, 228)      # bright lines / eyes (duotone mode)
MID = (26, 107, 112)       # hair mass, collar (duotone mode)
INK_THRESHOLD = 110
MID_THRESHOLD = 190
SCALE = 2                  # export at 2x for crisp browser scaling
DOT_COLUMNS = 56
WEBP_QUALITY = 82


def load(source: Path, box: tuple[int, int, int, int]) -> Image.Image:
    with Image.open(source) as image:
        crop = image.convert("L").crop(box)
    return crop.filter(ImageFilter.GaussianBlur(0.5))


def portrait(rgb: Image.Image) -> Image.Image:
    """Cool-graded portrait: keep every tonal detail, tint toward the UI.

    Posterising (the duotone path) throws away the eyes and mouth, which made
    the avatar read as a hollow mask - so the shipped avatar keeps the full
    image and only shifts the colour temperature.
    """
    image = np.asarray(rgb).astype(np.float32) / 255.0
    lum = image @ np.array([0.299, 0.587, 0.114], dtype=np.float32)
    # 55% desaturate, then tint cool, then a gentle S-curve.
    mixed = 0.45 * image + 0.55 * lum[..., None]
    mixed *= np.array([0.82, 0.98, 1.04], dtype=np.float32)
    # Gamma pulls the highlights down so the pale hair/skin keeps shape
    # instead of clipping to white on a dark panel.
    mixed = np.power(np.clip(mixed, 0.0, 1.0), 1.25) * 0.92
    mixed = np.clip((mixed - 0.5) * 1.12 + 0.46, 0.0, 1.0)
    out = Image.fromarray((mixed * 255).astype(np.uint8), "RGB")
    width, height = out.size
    return out.resize((width * SCALE, height * SCALE), Image.LANCZOS)


def duotone(gray: Image.Image) -> Image.Image:
    """RGBA hologram: transparent matte, two tones, soft edge."""
    lum = np.asarray(gray).astype(np.float32)
    height, width = lum.shape
    alpha = np.clip((MID_THRESHOLD - lum) / 18.0, 0.0, 1.0)

    out = np.zeros((height, width, 4), dtype=np.uint8)
    ink_weight = np.clip((INK_THRESHOLD - lum) / 25.0, 0.0, 1.0)[..., None]
    mid_rgb = np.array(MID, dtype=np.float32)
    ink_rgb = np.array(INK, dtype=np.float32)
    out[..., :3] = (mid_rgb * (1 - ink_weight) + ink_rgb * ink_weight).astype(np.uint8)
    out[..., 3] = (alpha * 255).astype(np.uint8)

    image = Image.fromarray(out, "RGBA")
    image = image.resize((width * SCALE, height * SCALE), Image.LANCZOS)
    # 12-colour palette keeps the file small without visible banding.
    return image.quantize(colors=12, method=Image.FASTOCTREE)


def dots(gray: Image.Image, columns: int = DOT_COLUMNS) -> str:
    """Emit a dot-matrix SVG (circles on a grid) for the degraded states."""
    width, height = gray.size
    rows = max(1, round(columns * height / width))
    small = gray.resize((columns, rows), Image.LANCZOS)
    lum = np.asarray(small).astype(np.float32)

    cell = 100.0 / columns
    radius = cell * 0.42
    parts = [
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 {100 * rows / columns:.3f}" '
        f'width="{columns}" height="{rows}" fill="currentColor">'
    ]
    for y in range(rows):
        for x in range(columns):
            value = lum[y, x]
            if value >= MID_THRESHOLD:
                continue
            # Halftone: darker cells get bigger dots.
            weight = min(1.0, (MID_THRESHOLD - value) / MID_THRESHOLD)
            dot = cell * (0.18 + 0.30 * weight)
            parts.append(
                f'<circle cx="{(x + 0.5) * cell:.2f}" cy="{(y + 0.5) * cell:.2f}" '
                f'r="{dot:.3f}"/>'
            )
    parts.append("</svg>")
    return "".join(parts)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", required=True, help="character sheet PNG")
    parser.add_argument("--out", default="app/static/avatars")
    parser.add_argument("--states", nargs="+", default=["idle", "confused"], choices=sorted(CROPS))
    parser.add_argument("--dots", action="store_true", help="also emit the dot-matrix SVG")
    parser.add_argument("--mode", choices=("portrait", "duotone"), default="portrait")
    args = parser.parse_args(argv)

    source = Path(args.source)
    if not source.exists():
        print(f"source not found: {source}", file=sys.stderr)
        return 2

    out_dir = Path(args.out)
    out_dir.mkdir(parents=True, exist_ok=True)
    for name in args.states:
        gray = load(source, CROPS[name])
        if args.mode == "portrait":
            with Image.open(source) as sheet:
                rgb = sheet.convert("RGB").crop(CROPS[name])
            target = out_dir / f"{name}.webp"
            portrait(rgb).save(target, quality=WEBP_QUALITY, method=6)
        else:
            target = out_dir / f"{name}.png"
            duotone(gray).save(target, optimize=True)
        print(f"{name:14s} -> {target} ({target.stat().st_size // 1024} kB)")
        if args.dots and args.mode == "duotone":
            svg = out_dir / f"{name}-dots.svg"
            svg.write_text(dots(gray), encoding="utf-8")
            print(f"{'':14s} -> {svg} ({svg.stat().st_size // 1024} kB)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
