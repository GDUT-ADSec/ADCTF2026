"""把 ZIP 按 LSB 规则藏进 PNG 的 RGB 三通道。

规则（与 SPEC §4 一致）：
  - 样本序列：行优先，每像素内 R→G→B（alpha 不参与）
  - 每 8 个连续样本的最低位（plane 0）拼成 1 字节
  - 字节内位序：MSB first（先发 bit7）——这样 StegSolve 的 LSB First 选项能直接读对
  - 数据无头部，ZIP 从第 1 个字节直接开始；其后样本保持不变

用法：
    uv run main.py embed    # image.png + dnsmaster.zip -> output.png
    uv run main.py extract  # output.png -> recovered.zip
"""

from __future__ import annotations

import argparse
import hashlib
from pathlib import Path

import numpy as np
from PIL import Image


def capacity_bytes(width: int, height: int) -> int:
    return width * height * 3 // 8


def embed(carrier: Path, payload: Path, output: Path) -> None:
    img = Image.open(carrier)
    if img.mode not in ("RGB", "RGBA"):
        img = img.convert("RGB")

    arr = np.array(img)
    h, w = arr.shape[:2]
    cap = capacity_bytes(w, h)

    data = payload.read_bytes()
    if len(data) > cap:
        raise SystemExit(f"[!] 容量不够：需要 {len(data):,} B，只有 {cap:,} B")

    bits = np.unpackbits(np.frombuffer(data, dtype=np.uint8), bitorder="big")

    # 只取 RGB，形状 (h*w*3,)，顺序正是 行优先 / R→G→B
    flat = arr[:, :, :3].reshape(-1)
    flat[: bits.size] = (flat[: bits.size] & 0xFE) | bits
    arr[:, :, :3] = flat.reshape(h, w, 3)

    Image.fromarray(arr, mode=img.mode).save(output)

    print(f"[✓] {output}  {output.stat().st_size:,} B")
    print(f"    载体     : {carrier} ({w}×{h}, mode={img.mode})")
    print(f"    载荷     : {payload}  {len(data):,} B")
    print(f"    容量     : {cap:,} B，占用 {100 * len(data) / cap:.1f}%")
    print(f"    改写样本 : {bits.size:,} / {h * w * 3:,}")
    print(f"    载荷SHA256: {hashlib.sha256(data).hexdigest()}")


def extract(image: Path, output: Path) -> None:
    img = Image.open(image)
    if img.mode not in ("RGB", "RGBA"):
        img = img.convert("RGB")

    arr = np.array(img)
    h, w = arr.shape[:2]

    bits = (arr[:, :, :3].reshape(-1) & 1).astype(np.uint8)
    data = np.packbits(bits, bitorder="big").tobytes()

    # ZIP 的实际长度由 EOCD 决定，这里按魔数定位并读 EOCD 里的目录结束位置
    start = data.find(b"PK\x03\x04")
    if start < 0:
        raise SystemExit("[!] 没找到 ZIP 魔数")
    end = data.rfind(b"PK\x05\x06")
    if end < 0:
        raise SystemExit("[!] 没找到 ZIP 目录结束标记")
    total = end + 22 + int.from_bytes(data[end + 20:end + 22], "little")
    blob = data[start:total]

    output.write_bytes(blob)
    print(f"[✓] {output}  {len(blob):,} B")
    print(f"    载荷SHA256: {hashlib.sha256(blob).hexdigest()}")


def main() -> None:
    here = Path(__file__).resolve().parent

    ap = argparse.ArgumentParser(description="PNG LSB 隐写（RGB 三通道，LSB first）")
    ap.add_argument("action", choices=["embed", "extract"])
    ap.add_argument("--carrier", type=Path, default=here / "image.png")
    ap.add_argument("--payload", type=Path, default=here / "dnsmaster.zip")
    ap.add_argument("--output", type=Path, default=None)
    args = ap.parse_args()

    if args.action == "embed":
        embed(args.carrier, args.payload, args.output or here / "output.png")
    else:
        extract(args.carrier, args.output or here / "recovered.zip")


if __name__ == "__main__":
    main()
