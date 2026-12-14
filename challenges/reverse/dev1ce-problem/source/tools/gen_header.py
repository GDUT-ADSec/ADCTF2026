"""从 challenge.json 生成 C++ 构建期头文件（source/build/gen/secrets.h）。

原则：flag 与 seal 只以混淆/承诺形式进入二进制，源码里不含明文。
"""

from __future__ import annotations

import hashlib
import sys

import common as C


def xor_key_for(flag: str) -> bytes:
    return hashlib.sha256(b"flag1-key|" + flag.encode()).digest()[:8]


def obfuscate(data: bytes, key: bytes) -> bytes:
    return bytes(b ^ key[i % len(key)] for i, b in enumerate(data))


def c_bytes(name: str, data: bytes, const: bool = True) -> str:
    body = ", ".join(f"0x{b:02x}" for b in data)
    if const:
        return f"static const unsigned char {name}[{len(data)}] = {{ {body} }};\n"
    return f"static unsigned char {name}[{len(data)}] __attribute__((unused)) = {{ {body} }};\n"


def main() -> int:
    cfg = C.load_config()
    C.ensure_dirs()
    out_dir = C.BUILD / "gen"
    out_dir.mkdir(parents=True, exist_ok=True)

    flag1 = cfg["flags"]["flag1"]
    key = xor_key_for(flag1)
    obf = obfuscate(flag1.encode(), key)

    lc = cfg["logic_channel"]
    salts = [int(s, 16) for s in lc["salts"]]
    logic_h = C.logic_hex(cfg)
    aes_key = C.derive_key(cfg, cfg["materials"]["img_hex"], cfg["materials"]["aud_hex"], logic_h)
    seal = hashlib.sha256(b"SEAL|" + aes_key).digest()[:4]

    lines = [
        "// 由 source/tools/gen_header.py 生成，请勿手改。",
        "#pragma once",
        "",
        "// 试炼口令（Flag 1）：逐字节 XOR 混淆，运行时还原",
        c_bytes("kFlag1Obf", obf).rstrip("\n"),
        c_bytes("kFlag1Key", key).rstrip("\n"),
        "",
        "// 恢复密封承诺：SHA-256(\"SEAL|\" + AES-256 key) 的前 4 字节（可变数组，保证落盘为可见字节）",
        c_bytes("kSealId", seal, const=False).rstrip("\n"),
        "",
        "// 逻辑通道常量（与障碍/道具生成共用）",
        f"static const unsigned int kMixSeed = 0x{int(lc['seed'], 16):08X}u;",
        "static const unsigned int kMixSalt[8] = { "
        + ", ".join(f"0x{s:08X}u" for s in salts)
        + " };",
        f"static const unsigned int kByteSelectorShift = {int(lc.get('byte_selector_shift', 16))};",
        "",
    ]
    path = out_dir / "secrets.h"
    path.write_text("\n".join(lines), encoding="utf-8", newline="\n")
    print(f"[gen] {path.relative_to(C.ROOT)}  flag1={len(flag1)}B  seal={seal.hex()}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
