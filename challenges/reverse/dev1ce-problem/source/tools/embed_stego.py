"""把隐写叠加到素材母版上，产出最终随 exe 内嵌的素材。

产物目录：source/build/assets/
  star.png  ← 母版 + Alpha-LSB(IMG)
  boot.wav     ← 母版 + 16 音调(AUD)
  其余素材原样复制（先复制后隐写，避免二次叠加）。
"""

from __future__ import annotations

import shutil
import sys

import numpy as np
from PIL import Image

import common as C
import stego


def main() -> int:
    cfg = C.load_config()
    C.ensure_dirs()
    C.ASSETS.mkdir(parents=True, exist_ok=True)

    for name in ("background.png", "ruby_bayonet.png", "eternal_awp.png", "font.png",
                 "pickup.wav", "death.wav"):
        shutil.copyfile(C.MASTER / name, C.ASSETS / name)

    # ---- 视觉通道 ----
    img_hex = cfg["materials"]["img_hex"]
    img = Image.open(C.MASTER / "star.png").convert("RGBA")
    img = stego.embed_alpha_lsb(img, bytes.fromhex(img_hex))
    img.save(C.ASSETS / "star.png", format="PNG", optimize=False, compress_level=6)

    back = stego.extract_alpha_lsb(Image.open(C.ASSETS / "star.png"))
    if back.hex() != img_hex:
        raise SystemExit(f"视觉通道回读不一致：{back.hex()} != {img_hex}")
    changed = int((np.asarray(img)[:, :, 3] == 254).sum())
    print(f"[stego] star.png  IMG={img_hex}  回读 OK  alpha=254 的星体像素={changed}")

    # ---- 听觉通道 ----
    aud_hex = cfg["materials"]["aud_hex"]
    samples, sr = stego.read_wav(C.MASTER / "boot.wav")
    samples = stego.embed_tones(samples, aud_hex, sr)
    stego.write_wav(C.ASSETS / "boot.wav", samples, sr)

    back_samples, sr2 = stego.read_wav(C.ASSETS / "boot.wav")
    got = stego.extract_tones(back_samples, sr2)
    if got != aud_hex.lower():
        raise SystemExit(f"听觉通道回读不一致：{got} != {aud_hex}")
    print(f"[stego] boot.wav     AUD={aud_hex}  回读 OK")

    for p in sorted(C.ASSETS.iterdir()):
        print(f"[asset] {p.name:20s} {p.stat().st_size:>8d} B  sha256={C.sha256_file(p)[:16]}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
