"""出题人完整题解（一条命令跑完 #1 与 #2 的全部步骤）。

    python source/tools/solve.py            # 从 attachments/ 出发解到底
    python source/tools/solve.py --exe X --core Y

等价于 writeup/writeup.md 里手动执行的全过程。
"""

from __future__ import annotations

import argparse
import hashlib
import io
import sys
import zipfile
from pathlib import Path

from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from PIL import Image

import common as C
import extract_assets
import stego

AAD = b"DEVICE/RESTORE/v1"


def parse_container(blob: bytes):
    magic, nonce, ciphertext = blob[:4], blob[4:16], blob[16:]
    if magic != b"CORE":
        raise ValueError("魔数不是 CORE")
    if len(ciphertext) < 16:
        raise ValueError("容器过短")
    return nonce, ciphertext


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--exe", default=str(C.ATTACH / "dev1ceProblem.exe"))
    ap.add_argument("--core", default=str(C.ATTACH / "core.dat"))
    ap.add_argument("--workdir", default=str(C.BUILD / "solve"))
    ap.add_argument("--quiet", action="store_true")
    args = ap.parse_args()

    exe = Path(args.exe)
    core = Path(args.core)
    work = Path(args.workdir)

    def say(msg: str) -> None:
        if not args.quiet:
            print(msg)

    say("[1] 从 exe 的 PE 资源导出素材")
    assets = extract_assets.extract(exe, work)
    for name in sorted(assets):
        say(f"    {name:18s} {assets[name].stat().st_size:>8d} B")

    say("[2] 视觉通道：star.png 的 Alpha-LSB（星体像素，行优先，MSB first）")
    img = Image.open(assets["STAR_PNG"]).convert("RGBA")
    img_hex = stego.extract_alpha_lsb(img).hex()
    say(f"    IMG = {img_hex}")

    say("[3] 听觉通道：boot.wav 的 16 音调")
    samples, sr = stego.read_wav(assets["BOOT_WAV"])
    aud_hex = stego.extract_tones(samples, sr)
    say(f"    AUD = {aud_hex}")

    say("[4] 逻辑通道：重建 mix_state 状态链")
    cfg = C.load_config()
    logic_hex = C.logic_hex(cfg)
    say(f"    LOGIC = {logic_hex}")

    say("[5] 派生密钥：SHA-256(DEVICE/RESTORE/v1|IMG|AUD|LOGIC|1993-10)")
    material = C.material(cfg, img_hex, aud_hex, logic_hex)
    key = hashlib.sha256(material).digest()
    say(f"    material = {material.decode()}")
    say(f"    key      = {key.hex()}")

    say("[6] AES-256-GCM 解 core.dat")
    blob = core.read_bytes()
    nonce, ciphertext = parse_container(blob)
    say(f"    magic=CORE nonce={nonce.hex()} ct={len(ciphertext)} B")
    plain = AESGCM(key).decrypt(nonce, ciphertext, AAD)
    say(f"    明文 {len(plain)} B（GCM 认证通过）")

    say("[7] 解开载荷 ZIP")
    with zipfile.ZipFile(io.BytesIO(plain)) as zf:
        for info in zf.infolist():
            say(f"    {info.filename:22s} {info.file_size:>7d} B")
        flag2 = zf.read("flag.txt").decode().strip()

    say("[8] 结果")
    say(f"    FLAG#1（试炼口令，需游戏中获取）: {cfg['flags']['flag1']}")
    say(f"    FLAG#2（核心数据）            : {flag2}")
    print(flag2)
    return 0


if __name__ == "__main__":
    sys.exit(main())
