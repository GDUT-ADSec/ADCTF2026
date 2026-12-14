"""共用工具：路径、配置、逻辑通道、KDF、容器封装。

出题人唯一真源是 source/config/challenge.json，本模块是它的读写门面。
"""

from __future__ import annotations

import hashlib
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / "source"
BUILD = SOURCE / "build"
MASTER = BUILD / "assets_master"
ASSETS = BUILD / "assets"
CONFIG_PATH = SOURCE / "config" / "challenge.json"
ATTACH = ROOT / "attachments"

M32 = 0xFFFFFFFF

# ---- 逻辑通道（必须与 source/game/logic.cpp 完全一致）--------------------


def mix_state(s: int) -> int:
    s &= M32
    s ^= s >> 13
    s = (s * 0x85EBCA6B) & M32
    s ^= s >> 16
    s = (s * 0xC2B2AE35) & M32
    s ^= s >> 16
    return s & M32


def logic_bytes(cfg: dict) -> bytes:
    lc = cfg["logic_channel"]
    s = int(lc["seed"], 16) & M32
    shift = int(lc.get("byte_selector_shift", 16))
    out = bytearray()
    for salt in lc["salts"]:
        s = mix_state(s ^ int(salt, 16))
        out.append((s >> shift) & 0xFF)
    return bytes(out)


def logic_hex(cfg: dict) -> str:
    return logic_bytes(cfg).hex()


# ---- 密钥派生 ------------------------------------------------------------


def material(cfg: dict, img_hex: str, aud_hex: str, logic_hex_: str) -> bytes:
    k = cfg["kdf"]
    sep = k["separator"]
    return (k["prefix"] + img_hex + sep + aud_hex + sep + logic_hex_ + k["suffix"]).encode("ascii")


def derive_key(cfg: dict, img_hex: str, aud_hex: str, logic_hex_: str) -> bytes:
    return hashlib.sha256(material(cfg, img_hex, aud_hex, logic_hex_)).digest()


# ---- 配置 ----------------------------------------------------------------


def load_config(path: Path | None = None) -> dict:
    with open(path or CONFIG_PATH, "r", encoding="utf-8") as fh:
        return json.load(fh)


def save_config(cfg: dict, path: Path | None = None) -> None:
    with open(path or CONFIG_PATH, "w", encoding="utf-8", newline="\n") as fh:
        json.dump(cfg, fh, ensure_ascii=False, indent=2)
        fh.write("\n")


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as fh:
        for chunk in iter(lambda: fh.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def ensure_dirs() -> None:
    for d in (BUILD, MASTER, ASSETS, ATTACH, ATTACH / "assets"):
        d.mkdir(parents=True, exist_ok=True)
