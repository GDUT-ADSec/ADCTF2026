"""生成素材母版：图片、音频、字体图集。

母版是"干净"的（不含隐写），隐写由 embed_stego.py 叠加。
所有随机过程固定种子，产物字节级可复现。
"""

from __future__ import annotations

import math
import shutil
import struct
import sys
import wave
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

import common as C

SR = 44100

BG = (0xF7, 0xF7, 0xF7)
INK = (0x53, 0x53, 0x53)
STAR_FILL = (0x11, 0x11, 0x11)

FONT_SIZE = 14
CELL_W, CELL_H = 10, 20
FONT_COLS, FONT_ROWS = 16, 6


# --------------------------------------------------------------------------
# 图片
# --------------------------------------------------------------------------


def _star_polygon(cx: float, cy: float, outer: float, inner: float) -> list[tuple[float, float]]:
    pts = []
    for i in range(10):
        r = outer if i % 2 == 0 else inner
        ang = math.radians(-90 + i * 36)
        pts.append((cx + r * math.cos(ang), cy + r * math.sin(ang)))
    return pts


def render_star(size: int = 64, ss: int = 8) -> Image.Image:
    """黑色五角星：星体 alpha=255，星外 alpha=0（二值 alpha，保证取序唯一）。"""
    big = Image.new("RGBA", (size * ss, size * ss), (0, 0, 0, 0))
    d = ImageDraw.Draw(big)
    c = size * ss / 2
    outer = size * ss * 0.46
    inner = outer * 0.382
    pts = _star_polygon(c, c, outer, inner)
    d.polygon(pts, fill=STAR_FILL + (255,))

    small = big.resize((size, size), Image.LANCZOS)
    px = small.load()
    out = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    op = out.load()
    for y in range(size):
        for x in range(size):
            r, g, b, a = px[x, y]
            if a >= 128:
                op[x, y] = (STAR_FILL[0], STAR_FILL[1], STAR_FILL[2], 255)
            else:
                op[x, y] = (0, 0, 0, 0)
    return out


def _cloud(d: ImageDraw.ImageDraw, x: float, y: float, w: float, h: float, alpha: int = 255) -> None:
    d.ellipse([x, y, x + w, y + h], fill=(0xE8, 0xE8, 0xE8, alpha))
    d.ellipse([x + w * 0.30, y - h * 0.45, x + w * 0.80, y + h * 0.65], fill=(0xE8, 0xE8, 0xE8, alpha))
    d.ellipse([x + w * 0.60, y + h * 0.10, x + w * 1.15, y + h * 0.95], fill=(0xE8, 0xE8, 0xE8, alpha))


def render_background(w: int = 880, h: int = 260) -> Image.Image:
    """极淡的视差云层，横向可无缝平铺。"""
    img = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    clouds = [
        (70, 58, 84, 22),
        (300, 96, 62, 16),
        (520, 46, 96, 24),
        (700, 130, 54, 14),
        (840, 70, 74, 20),
    ]
    for (x, y, cw, ch) in clouds:
        for dx in (-w, 0, w):
            _cloud(d, x + dx, y, cw, ch)
    return img


def _rot45(pts: list[tuple[float, float]]) -> list[tuple[float, float]]:
    s = math.sqrt(0.5)
    return [(x * s - y * s, x * s + y * s) for x, y in pts]


def render_bayonet(size: int = 48, ss: int = 6) -> Image.Image:
    """红宝石刺刀：整体 45° 斜放（刀尖朝右上），绯红刀身 + 暗钢护手 + 宝石尾坠。"""
    big = Image.new("RGBA", (size * ss, size * ss), (0, 0, 0, 0))
    d = ImageDraw.Draw(big)
    half = size * ss / 2

    def P(pts):
        return [(half + x * ss, half + y * ss) for x, y in _rot45(pts)]

    def L(pts, color, w_scale=0.8):
        d.line(P(pts), fill=color, width=max(1, int(ss * w_scale)), joint="curve")

    blade = (0xC6, 0x28, 0x28, 255)
    edge = (0x7F, 0x14, 0x14, 255)
    shine = (0xEF, 0x9A, 0x9A, 255)
    steel = (0x53, 0x53, 0x53, 255)
    steel_hi = (0x7A, 0x7A, 0x7A, 255)
    dark = (0x2B, 0x2B, 0x2B, 255)
    leather = (0x8D, 0x6E, 0x63, 255)
    ruby = (0xE5, 0x39, 0x35, 255)

    # 刀身（上尖下宽）
    d.polygon(P([(0, -21), (4.6, -3), (4.6, 2.4), (-4.6, 2.4), (-4.6, -3)]), fill=blade)
    L([(0, -21), (4.6, -3), (4.6, 2.4), (-4.6, 2.4), (-4.6, -3), (0, -21)], edge, 0.55)
    L([(0, -18), (0, 1.6)], shine, 0.5)                      # 中脊高光
    # 护手
    d.polygon(P([(-9.5, 2.4), (9.5, 2.4), (9.5, 5.4), (-9.5, 5.4)]), fill=steel)
    L([(-9.5, 2.6), (9.5, 2.6)], steel_hi, 0.45)
    # 握柄
    d.polygon(P([(-3.6, 5.4), (3.6, 5.4), (3.6, 15.5), (-3.6, 15.5)]), fill=dark)
    L([(-3.6, 8.2), (3.6, 8.2)], leather, 0.45)
    L([(-3.6, 11.6), (3.6, 11.6)], leather, 0.45)
    # 尾端红宝石
    d.polygon(P([(0, 15.2), (3.2, 17.6), (0, 20.2), (-3.2, 17.6)]), fill=ruby)

    return big.resize((size, size), Image.LANCZOS)


def render_awp(w: int = 64, h: int = 28, ss: int = 4) -> Image.Image:
    """永恒 AWP：冷灰狙击枪（枪托 / 机匣 / 瞄准镜 / 两脚架）+ 青色微光。"""
    big = Image.new("RGBA", (w * ss, h * ss), (0, 0, 0, 0))
    d = ImageDraw.Draw(big)

    def R(x0, y0, x1, y1, color):
        d.rectangle([x0 * ss, y0 * ss, x1 * ss, y1 * ss], fill=color)

    def Poly(pts, color):
        d.polygon([(x * ss, y * ss) for x, y in pts], fill=color)

    body = (0x4A, 0x4A, 0x4A, 255)
    body_hi = (0x66, 0x66, 0x66, 255)
    dark = (0x2B, 0x2B, 0x2B, 255)
    scope_c = (0x37, 0x47, 0x4F, 255)
    cyan = (0x4F, 0xC3, 0xF7, 255)

    # 枪托
    Poly([(1, 15), (7, 11.5), (21, 11.5), (21, 18.5), (7, 19.5), (1, 17.5)], body)
    # 机匣
    R(21, 11.5, 45, 17, body)
    R(21, 11.5, 45, 12.2, body_hi)
    # 枪管 + 消焰器
    R(45, 12.6, 60, 15.6, dark)
    R(60, 11.8, 63.5, 16.4, dark)
    R(60, 13.2, 63.5, 15, cyan)
    # 瞄准镜（镜筒 + 前后端 + 镜片反光）
    R(26, 5.2, 39, 9.4, scope_c)
    R(24, 6.2, 26, 8.4, scope_c)
    R(39, 6.2, 41.5, 8.4, scope_c)
    R(26.5, 6.2, 28.2, 8.4, cyan)
    # 镜桥
    R(29, 9.4, 31, 11.5, dark)
    R(34, 9.4, 36, 11.5, dark)
    # 弹匣
    Poly([(29, 17), (36, 17), (34.5, 23), (28, 23)], dark)
    # 握把
    Poly([(22, 17), (27.5, 17), (25.5, 24), (20.5, 24)], (0x37, 0x37, 0x37, 255))
    # 扳机护圈
    d.arc([24 * ss, 17 * ss, 30 * ss, 21 * ss], 0, 180, fill=dark, width=max(1, ss // 2))
    # 两脚架
    d.line([(52 * ss, 15.6 * ss), (47 * ss, 23 * ss)], fill=dark, width=max(1, int(ss * 0.7)))
    d.line([(55 * ss, 15.6 * ss), (59 * ss, 23 * ss)], fill=dark, width=max(1, int(ss * 0.7)))

    return big.resize((w, h), Image.LANCZOS)


def render_font() -> tuple[Image.Image, int]:
    """把 DejaVuSansMono 烘成 ASCII 32..126 的字形图集（白字 + alpha）。"""
    font_path = C.SOURCE / "assets" / "fonts" / "DejaVuSansMono.ttf"
    if not font_path.exists():
        raise SystemExit(f"缺少字体文件：{font_path}")
    font = ImageFont.truetype(str(font_path), FONT_SIZE)
    ascent, _ = font.getmetrics()
    atlas = Image.new("RGBA", (FONT_COLS * CELL_W, FONT_ROWS * CELL_H), (0, 0, 0, 0))
    d = ImageDraw.Draw(atlas)
    over = []
    for code in range(32, 127):
        ch = chr(code)
        i = code - 32
        cx, cy = (i % FONT_COLS) * CELL_W, (i // FONT_COLS) * CELL_H
        d.text((cx, cy + ascent), ch, font=font, fill=(255, 255, 255, 255), anchor="ls")
        w = font.getlength(ch)
        if w > CELL_W - 0.5:
            over.append((ch, round(w, 2)))
    if over:
        print(f"[font] 警告：以下字形宽度超过单元格：{over}")
    return atlas, ascent


# --------------------------------------------------------------------------
# 音频
# --------------------------------------------------------------------------


def write_wav(path: Path, samples: np.ndarray, sr: int = SR) -> None:
    data = np.clip(samples, -1.0, 1.0)
    pcm = (data * 32767.0).astype("<i2")
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes(pcm.tobytes())


def t_axis(dur: float, sr: int = SR) -> np.ndarray:
    return np.arange(int(round(dur * sr)), dtype=np.float64) / sr


def env_ad(n: int, sr: int, attack: float, release: float) -> np.ndarray:
    a = max(1, int(attack * sr))
    r = max(1, int(release * sr))
    e = np.ones(n)
    e[:a] = np.linspace(0.0, 1.0, a)
    if r < n:
        e[-r:] = np.linspace(1.0, 0.0, r)
    return e


def synth_boot_bed(dur: float = 6.4) -> np.ndarray:
    """实验室启动音底噪：低频 drone + 双音提示，留给音符通道干净的频段。"""
    t = t_axis(dur)
    n = t.size
    bed = 0.035 * np.sin(2 * np.pi * 110.0 * t) + 0.018 * np.sin(2 * np.pi * 220.0 * t)
    bed *= 0.85 + 0.15 * np.sin(2 * np.pi * 0.25 * t)

    chime = np.zeros(n)
    for start, freq, amp in ((0.02, 523.25, 0.16), (0.30, 392.00, 0.13), (0.52, 659.25, 0.10)):
        i0 = int(start * SR)
        seg = t_axis(min(0.42, dur - start))
        e = env_ad(seg.size, SR, 0.004, 0.36)
        chime[i0:i0 + seg.size] += amp * e * np.sin(2 * np.pi * freq * seg)

    tail = np.ones(n)
    fade = int(0.9 * SR)
    tail[-fade:] = np.linspace(1.0, 0.0, fade)

    return np.clip((bed + chime) * tail, -1.0, 1.0)


def synth_pickup(dur: float = 0.18) -> np.ndarray:
    t = t_axis(dur)
    freq = np.linspace(880.0, 1420.0, t.size)
    phase = 2 * np.pi * np.cumsum(freq) / SR
    e = env_ad(t.size, SR, 0.003, 0.12)
    return np.clip(0.28 * e * np.sin(phase), -1.0, 1.0)


def synth_death(dur: float = 0.5) -> np.ndarray:
    t = t_axis(dur)
    freq = np.linspace(440.0, 86.0, t.size) ** 1.02
    phase = 2 * np.pi * np.cumsum(freq) / SR
    e = env_ad(t.size, SR, 0.002, 0.42)
    tone = 0.22 * np.sign(np.sin(phase)) * 0.7 + 0.22 * np.sin(phase)
    rng = np.random.default_rng(1993)
    noise = 0.05 * rng.standard_normal(t.size) * np.linspace(1.0, 0.0, t.size)
    return np.clip((tone + noise) * e, -1.0, 1.0)


# --------------------------------------------------------------------------


def install_font() -> None:
    """把随环境提供的 DejaVuSansMono 复制进仓库，保证构建可复现。"""
    dst = C.SOURCE / "assets" / "fonts" / "DejaVuSansMono.ttf"
    if dst.exists():
        return
    import matplotlib

    src = Path(matplotlib.get_data_path()) / "fonts" / "ttf" / "DejaVuSansMono.ttf"
    dst.parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(src, dst)
    print(f"[font] 已固化 {dst.relative_to(C.ROOT)}")


def main() -> int:
    C.ensure_dirs()
    C.MASTER.mkdir(parents=True, exist_ok=True)
    install_font()

    star = render_star()
    opaque = int((np.asarray(star)[:, :, 3] >= 128).sum())
    print(f"[img] star.png 星体像素={opaque}（需 >= 64）")
    if opaque < 64:
        raise SystemExit("星体像素不足，无法承载 8 字节 LSB 隐写")

    images = {
        "star.png": star,
        "background.png": render_background(),
        "ruby_bayonet.png": render_bayonet(),
        "eternal_awp.png": render_awp(),
    }
    for name, img in images.items():
        p = C.MASTER / name
        img.save(p, format="PNG", optimize=False, compress_level=6)
        print(f"[img] {name} {img.size[0]}x{img.size[1]} -> {p.stat().st_size} B")

    atlas, ascent = render_font()
    atlas.save(C.MASTER / "font.png", format="PNG", optimize=False, compress_level=6)
    print(f"[font] font.png {atlas.size[0]}x{atlas.size[1]} ascent={ascent}")

    write_wav(C.MASTER / "boot.wav", synth_boot_bed())
    write_wav(C.MASTER / "pickup.wav", synth_pickup())
    write_wav(C.MASTER / "death.wav", synth_death())
    for name in ("boot.wav", "pickup.wav", "death.wav"):
        p = C.MASTER / name
        with wave.open(str(p), "rb") as wf:
            dur = wf.getnframes() / wf.getframerate()
        print(f"[wav] {name} {dur:.3f}s -> {p.stat().st_size} B")

    return 0


if __name__ == "__main__":
    sys.exit(main())
