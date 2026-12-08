"""生成 writeup 配图：游戏截图、频谱图、LSB 可视化、密钥管线示意图。

图片内一律用英文标注，避免不同环境的字体缺字。
"""

from __future__ import annotations

import subprocess
import sys
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
from matplotlib.patches import FancyArrowPatch, Rectangle
from PIL import Image

import common as C
import extract_assets
import stego

IMG_DIR = C.ROOT / "writeup" / "images"


def shot(mode: str, name: str) -> None:
    tools = C.BUILD / "tools.exe"
    bmp = C.BUILD / f"wp_{mode}.bmp"
    subprocess.run([str(tools), "shot", str(bmp), mode], check=True, capture_output=True)
    Image.open(bmp).convert("RGB").save(IMG_DIR / name)
    print(f"[img] {name}")


def spectrogram() -> None:
    samples, sr = stego.read_wav(C.ASSETS / "boot.wav")
    fig, ax = plt.subplots(figsize=(11, 3.6), dpi=140)
    ax.specgram(samples, NFFT=4096, Fs=sr, noverlap=3072, cmap="magma", vmin=-150, vmax=-20)
    ax.set_ylim(180, 760)
    ax.set_xlim(0, 6.4)
    ax.set_xlabel("time (s)")
    ax.set_ylabel("frequency (Hz)")
    ax.set_title("boot.wav spectrogram — 16 hidden tones (0.6 s -> 5.4 s)", fontsize=10)
    for i in range(17):
        ax.axvline(0.6 + i * 0.3, color="#6fd3ff", lw=0.4, alpha=0.45)
    fig.tight_layout()
    fig.savefig(IMG_DIR / "03-spectrogram.png")
    plt.close(fig)
    print("[img] 03-spectrogram.png")


def lsb_visual() -> None:
    assets = extract_assets.extract(C.ATTACH / "dev1ceProblem.exe", C.BUILD / "wp_assets")
    stego_img = Image.open(assets["STAR_PNG"]).convert("RGBA")
    master = Image.open(C.MASTER / "star.png").convert("RGBA")

    a_stego = np.asarray(stego_img)[:, :, 3]
    a_master = np.asarray(master)[:, :, 3]
    mask = a_stego >= 128

    # LSB 位平面：0=暗，1=亮
    bits = (a_stego & 1).astype(np.uint8) * 255
    bits[~mask] = 0

    diff = np.zeros((*a_stego.shape, 3), dtype=np.uint8)
    changed = (a_stego != a_master) & mask
    diff[..., 0] = np.where(changed, 255, 235)
    diff[..., 1] = np.where(changed, 60, 235)
    diff[..., 2] = np.where(changed, 60, 235)

    fig, axes = plt.subplots(1, 4, figsize=(11, 3.1), dpi=140)
    axes[0].imshow(np.asarray(stego_img))
    axes[0].set_title("star.png (as embedded)", fontsize=9)
    axes[1].imshow(bits, cmap="gray")
    axes[1].set_title("alpha LSB plane (bit 0)", fontsize=9)
    axes[2].imshow(diff)
    axes[2].set_title(f"changed pixels: {int(changed.sum())}", fontsize=9)
    axes[3].imshow(np.asarray(master))
    axes[3].set_title("master (no stego)", fontsize=9)
    for ax in axes:
        ax.axis("off")
    fig.tight_layout()
    fig.savefig(IMG_DIR / "04-lsb.png")
    plt.close(fig)
    print("[img] 04-lsb.png")


def pipeline() -> None:
    fig, ax = plt.subplots(figsize=(11, 4.4), dpi=140)
    ax.set_xlim(0, 100)
    ax.set_ylim(0, 100)
    ax.axis("off")

    def box(x, y, w, h, text, fc="#ffffff", ec="#535353"):
        ax.add_patch(Rectangle((x, y), w, h, facecolor=fc, edgecolor=ec, lw=1.2))
        ax.text(x + w / 2, y + h / 2, text, ha="center", va="center", fontsize=8.5, color="#222222")

    def arrow(x1, y1, x2, y2):
        ax.add_patch(FancyArrowPatch((x1, y1), (x2, y2), arrowstyle="-|>", mutation_scale=12,
                                     color="#535353", lw=1.2))

    box(2, 74, 26, 14, "star.png\nRGBA alpha", fc="#ffe9e9")
    box(2, 50, 26, 14, "boot.wav\n16 tones", fc="#e9f3ff")
    box(2, 26, 26, 14, "dev1ceProblem.exe\nmix_state chain", fc="#eef7ea")
    box(2, 4, 26, 14, "incident.log\nhints only", fc="#f4f4f4")

    box(36, 74, 22, 14, "IMG\n8 bytes / 16 hex")
    box(36, 50, 22, 14, "AUD\n8 bytes / 16 hex")
    box(36, 26, 22, 14, "LOGIC\n8 bytes / 16 hex")

    box(64, 46, 34, 22,
        'SHA-256(\n"DEVICE/RESTORE/v1|"\n+IMG+"|"+AUD+"|"+LOGIC\n+"|1993-10")',
        fc="#fff8e1")
    box(64, 14, 34, 20, "AES-256-GCM\nCORE | nonce12 | ct | tag16", fc="#f3e9ff")

    for y in (78, 56, 32):
        arrow(28, y, 36, y)
    for y in (81, 57, 33):
        arrow(58, y, 64, 57 if y != 57 else 57)
    arrow(81, 46, 81, 34)

    ax.text(50, 96, "dev1ceProblem#2 — three-channel key reconstruction", ha="center",
            fontsize=11, color="#333333")
    fig.tight_layout()
    fig.savefig(IMG_DIR / "05-pipeline.png")
    plt.close(fig)
    print("[img] 05-pipeline.png")


def items() -> None:
    from PIL import ImageDraw

    tools = C.BUILD / "tools.exe"
    panels = []
    for mode, label in (("item-bayonet", "Ruby Bayonet   +50"),
                        ("item-awp", "Eternal AWP   +100 / 4s clear")):
        bmp = C.BUILD / f"wp_{mode}.bmp"
        subprocess.run([str(tools), "shot", str(bmp), mode], check=True, capture_output=True)
        crop = Image.open(bmp).convert("RGB").crop((470, 90, 730, 230))
        panels.append((crop.resize((520, 280), Image.NEAREST), label))

    width = sum(p.width for p, _ in panels) + 20
    canvas = Image.new("RGB", (width, 310), (255, 255, 255))
    draw = ImageDraw.Draw(canvas)
    x = 0
    for panel, label in panels:
        canvas.paste(panel, (x, 30))
        draw.text((x + 6, 8), label, fill=(60, 60, 60))
        x += panel.width + 20
    canvas.save(IMG_DIR / "06-items.png")
    print("[img] 06-items.png")


def bit_order() -> None:
    """图 07：前 64 个星体像素的取序与位序（行优先 / MSB first）。"""
    from PIL import ImageDraw

    img = Image.open(C.ASSETS / "star.png").convert("RGBA")
    px = img.load()
    coords = [(x, y) for y in range(img.height) for x in range(img.width) if px[x, y][3] >= 128]
    first = coords[:64]

    scale = 8
    panel_a = img.resize((img.width * scale, img.height * scale), Image.NEAREST)
    da = ImageDraw.Draw(panel_a)
    for (x, y) in first:
        da.rectangle([x * scale, y * scale, x * scale + scale - 1, y * scale + scale - 1],
                     outline=(0xE0, 0x20, 0x20, 255))

    cell = 34
    panel_b = Image.new("RGB", (8 * cell + 118, 8 * cell + 46), (255, 255, 255))
    db = ImageDraw.Draw(panel_b)
    db.text((6, 4), "pixel k -> byte k/8, bit 7-(k%8)", fill=(60, 60, 60))
    for k, (x, y) in enumerate(first):
        byte, bit = divmod(k, 8)
        cx = 62 + bit * cell
        cy = 40 + byte * cell
        value = px[x, y][3] & 1
        fill = (0x11, 0x11, 0x11) if value else (255, 255, 255)
        db.rectangle([cx, cy, cx + cell - 3, cy + cell - 3], fill=fill, outline=(0x99, 0x99, 0x99))
    for byte in range(8):
        db.text((6, 40 + byte * cell + 10), f"byte {byte}", fill=(60, 60, 60))
    for bit in range(8):
        db.text((62 + bit * cell + 8, 24), str(7 - bit), fill=(60, 60, 60))

    width = panel_a.width + 24 + panel_b.width
    height = max(panel_a.height, panel_b.height) + 34
    canvas = Image.new("RGB", (width, height), (255, 255, 255))
    dc = ImageDraw.Draw(canvas)
    dc.text((8, 8), "first 64 star pixels, row-major (red boxes)", fill=(60, 60, 60))
    canvas.paste(panel_a, (8, 28))
    canvas.paste(panel_b, (panel_a.width + 24, 24))
    canvas.save(IMG_DIR / "07-bit-order.png")
    print("[img] 07-bit-order.png")


def audio_notes() -> None:
    """图 08：每个音符的实测峰值 vs 映射表理论值。"""
    samples, sr = stego.read_wav(C.ASSETS / "boot.wav")
    idx, table, peaks, toks = [], [], [], []
    for i in range(16):
        center = stego.NOTE_START + i * stego.NOTE_STEP + stego.NOTE_STEP / 2
        seg = samples[int((center - 0.06) * sr) : int((center + 0.06) * sr)]
        f = stego.peak_frequency(seg, sr)
        tok = min(stego.TONES, key=lambda t: abs(stego.TONES[t] - f))
        idx.append(i)
        table.append(stego.TONES[tok])
        peaks.append(f)
        toks.append(tok)

    fig, ax = plt.subplots(figsize=(11, 3.4), dpi=140)
    for i, (t, p) in enumerate(zip(table, peaks)):
        ax.plot([i - 0.36, i + 0.36], [t, t], color="#8a8a8a", lw=5, solid_capstyle="butt")
    ax.scatter(idx, peaks, s=38, color="#C62828", zorder=3, label="detected peak")
    ax.set_xticks(idx)
    ax.set_xticklabels([f"{i}\n{t}" for i, t in zip(idx, toks)], fontsize=8)
    ax.set_xlabel("note index / hex nibble")
    ax.set_ylabel("frequency (Hz)")
    ax.set_title("boot.wav: per-note FFT peak vs. 16-tone table (grey = table value)", fontsize=10)
    ax.legend(loc="upper left", fontsize=8)
    ax.grid(axis="y", ls=":", lw=0.6, alpha=0.6)
    fig.tight_layout()
    fig.savefig(IMG_DIR / "08-audio-notes.png")
    plt.close(fig)
    print("[img] 08-audio-notes.png")


def main() -> int:
    IMG_DIR.mkdir(parents=True, exist_ok=True)
    shot("ready", "02-game-ready.png")
    shot("running", "02-game-running.png")
    shot("gameover", "02-game-over.png")
    items()
    spectrogram()
    lsb_visual()
    bit_order()
    audio_notes()
    pipeline()
    return 0


if __name__ == "__main__":
    sys.exit(main())
