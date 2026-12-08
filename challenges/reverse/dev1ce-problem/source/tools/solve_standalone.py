"""solve_standalone.py — 独立解题脚本（不依赖本仓库其它模块）

只依赖：pefile（可选，用于从 exe 提取资源）、Pillow、cryptography。

用法：
    python solve_standalone.py <dev1ceProblem.exe> <core.dat>
    python solve_standalone.py --assets <已导出的素材目录> <core.dat>

素材目录里需要有 star.png 与 boot.wav（名字任意，脚本按内容找）。
"""

from __future__ import annotations

import hashlib
import io
import sys
import tempfile
import wave
import zipfile
from pathlib import Path

import numpy as np
from PIL import Image

AAD = b"DEVICE/RESTORE/v1"

# ---- 三通道的已知常量（从 exe 静态提取）----------------------------------

MIX_SEED = 0x1BADB002
MIX_SALT = [0x9E3779B9, 0x85EBCA6B, 0xC2B2AE35, 0x27D4EB2F,
            0x165667B1, 0x7FEB352D, 0x846CA68B, 0x2F356EE3]

TONES = {"0": 261.63, "1": 277.18, "2": 293.66, "3": 311.13,
         "4": 329.63, "5": 349.23, "6": 369.99, "7": 392.00,
         "8": 415.30, "9": 440.00, "a": 466.16, "b": 493.88,
         "c": 523.25, "d": 554.37, "e": 587.33, "f": 622.25}

NOTE_START, NOTE_STEP, NOTE_LEN = 0.6, 0.30, 0.12


def mix(s: int) -> int:
    s &= 0xFFFFFFFF
    s ^= s >> 13
    s = (s * 0x85EBCA6B) & 0xFFFFFFFF
    s ^= s >> 16
    s = (s * 0xC2B2AE35) & 0xFFFFFFFF
    return (s ^ (s >> 16)) & 0xFFFFFFFF


def logic_hex() -> str:
    s = MIX_SEED
    out = bytearray()
    for k in MIX_SALT:
        s = mix(s ^ k)
        out.append((s >> 16) & 0xFF)
    return out.hex()


def img_hex_from(path: Path) -> str:
    im = Image.open(path).convert("RGBA")
    px = im.load()
    coords = [(x, y) for y in range(im.height) for x in range(im.width) if px[x, y][3] >= 128]
    bits = [px[c][3] & 1 for c in coords[:64]]
    return bytes(int("".join(map(str, bits[i * 8:(i + 1) * 8])), 2) for i in range(8)).hex()


def aud_hex_from(path: Path) -> str:
    with wave.open(str(path)) as wf:
        sr = wf.getframerate()
        x = np.frombuffer(wf.readframes(wf.getnframes()), dtype="<i2") / 32768.0
    out = []
    for i in range(16):
        center = NOTE_START + i * NOTE_STEP + NOTE_LEN / 2
        half = NOTE_LEN / 2
        seg = x[int((center - half) * sr):int((center + half) * sr)]
        spec = np.abs(np.fft.rfft(seg * np.hanning(seg.size)))
        freqs = np.fft.rfftfreq(seg.size, 1.0 / sr)
        band = (freqs > 240) & (freqs < 660)
        f = freqs[band][np.argmax(spec[band])]
        if i < 3:
            print(f"    note {i}: peak {f:7.2f} Hz")
        out.append(min(TONES, key=lambda t: abs(TONES[t] - f)))
    return "".join(out)


def extract_from_exe(exe: Path, outdir: Path) -> None:
    import pefile

    names = {"STAR_PNG": "star.png", "BOOT_WAV": "boot.wav"}
    pe = pefile.PE(str(exe))
    image = pe.get_memory_mapped_image()
    outdir.mkdir(parents=True, exist_ok=True)
    for type_entry in pe.DIRECTORY_ENTRY_RESOURCE.entries:
        if type_entry.id != pefile.RESOURCE_TYPE["RT_RCDATA"]:
            continue
        for name_entry in type_entry.directory.entries:
            name = name_entry.name.string.decode() if name_entry.name else ""
            if name not in names:
                continue
            for lang in name_entry.directory.entries:
                d = lang.data.struct
                (outdir / names[name]).write_bytes(image[d.OffsetToData:d.OffsetToData + d.Size])


def main() -> int:
    args = sys.argv[1:]
    if not args:
        print(__doc__)
        return 1

    if args[0] == "--assets":
        assets = Path(args[1])
        core = Path(args[2])
    else:
        exe, core = Path(args[0]), Path(args[1])
        assets = Path.cwd() / "extracted_assets"
        print(f"[1] 从 {exe.name} 提取 STAR_PNG / BOOT_WAV -> {assets}")
        extract_from_exe(exe, assets)

    print("[2] 视觉通道（alpha LSB，行优先，MSB first）")
    img = img_hex_from(assets / "star.png")
    print(f"    IMG = {img}")

    print("[3] 音频通道（16 个音调，FFT 峰值 → C4..D#5）")
    aud = aud_hex_from(assets / "boot.wav")
    print(f"    AUD = {aud}")

    print("[4] 逻辑通道（8 轮 mix_state）")
    lg = logic_hex()
    print(f"    LOGIC = {lg}")

    material = f"DEVICE/RESTORE/v1|{img}|{aud}|{lg}|1993-10".encode()
    key = hashlib.sha256(material).digest()
    seal = hashlib.sha256(b"SEAL|" + key).digest()[:4].hex()
    print(f"[5] material = {material.decode()}")
    print(f"    key      = {key.hex()}")
    print(f"    seal     = {seal}  (期望 e44e4f7b)")

    from cryptography.hazmat.primitives.ciphers.aead import AESGCM

    blob = core.read_bytes()
    print(f"[6] core.dat: magic={blob[:4]!r} nonce={blob[4:16].hex()} ct={len(blob) - 16} B")
    plain = AESGCM(key).decrypt(blob[4:16], blob[16:], AAD)
    print(f"    明文 {len(plain)} B，GCM 认证通过")

    with zipfile.ZipFile(io.BytesIO(plain)) as zf:
        for info in zf.infolist():
            print(f"    {info.filename:22s} {info.file_size:>6d} B")
        flag = zf.read("flag.txt").decode().strip()

    print(f"\nFLAG = {flag}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
