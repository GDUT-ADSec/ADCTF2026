"""构造 core.dat：ZIP 载荷 -> AES-256-GCM 封装。

容器布局：b"CORE" | nonce(12) | ciphertext(...) | tag(16)
AAD = b"DEVICE/RESTORE/v1"（与 KDF 前缀同源）
"""

from __future__ import annotations

import hashlib
import io
import struct
import sys
import zipfile

from cryptography.hazmat.primitives.ciphers.aead import AESGCM

import common as C

AAD = b"DEVICE/RESTORE/v1"


def terminal_backup(seed: int = 1993, size: int = 4096) -> bytes:
    """构造一份"终端备份"二进制：固定头 + 确定性伪随机负载。"""
    head = b"RKKLAB\x00TERMINAL\x00BACKUP\x00v1\x00"
    digest = hashlib.sha256(b"terminal-backup|%d" % seed).digest()
    body = bytearray()
    block = digest
    while len(body) < size - len(head):
        block = hashlib.sha256(block).digest()
        body.extend(block)
    payload = head + bytes(body[: size - len(head)])
    return payload


def incident_report(flag2: str) -> str:
    return (
        "RKK LABORATORY — INCIDENT REPORT #1993-10\n"
        "==========================================\n"
        "\n"
        "多台重要终端在 20 分钟窗口内被同一份样本感染。样本并未破坏系统，\n"
        "而是加密了终端上的工作文件，并留下一个可交互的小游戏作为「谈判界面」。\n"
        "\n"
        "样本声称：达到指定分数即发放恢复密钥。经核验，该口令仅解锁试炼终端，\n"
        "与核心数据容器 CORE 的加密密钥无关。\n"
        "\n"
        "现场取证结论：真正的恢复材料被拆分到三个互不重叠的通道中——\n"
        "视觉（样本自带的图像资源）、听觉（启动音效）、逻辑（程序内部的\n"
        "状态机）。任何单通道都无法独立恢复核心数据。\n"
        "\n"
        "本报告由应急小组在隔离环境中生成，随容器一同加密保存。\n"
        "\n"
        "—— 现场记录员 K.\n"
        "\n"
        "flag 备份：%s\n" % flag2
    )


def _entry(name: str) -> zipfile.ZipInfo:
    """固定时间戳的 ZIP 条目，保证 core.dat 字节级可复现。"""
    info = zipfile.ZipInfo(name, date_time=(1993, 10, 1, 0, 0, 0))
    info.compress_type = zipfile.ZIP_STORED
    info.external_attr = 0o644 << 16
    return info


def build_payload(cfg: dict) -> bytes:
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", compression=zipfile.ZIP_STORED) as zf:
        zf.writestr(_entry("terminal_backup.dat"), terminal_backup())
        zf.writestr(_entry("incident_report.txt"), incident_report(cfg["flags"]["flag2"]))
        zf.writestr(_entry("flag.txt"), cfg["flags"]["flag2"] + "\n")
    return buf.getvalue()


def main() -> int:
    cfg = C.load_config()
    C.ensure_dirs()

    logic = C.logic_hex(cfg)
    key = C.derive_key(cfg, cfg["materials"]["img_hex"], cfg["materials"]["aud_hex"], logic)
    payload = build_payload(cfg)

    # 确定性 nonce：同一份配置重复构建得到同一份 core.dat
    nonce = hashlib.sha256(b"nonce|" + key).digest()[:12]
    ct = AESGCM(key).encrypt(nonce, payload, AAD)

    magic = cfg["container"]["magic"].encode("ascii")
    blob = magic + nonce + ct
    out = C.ATTACH / "core.dat"
    out.write_bytes(blob)

    # 自检：解密回环
    dec = AESGCM(key).decrypt(nonce, ct, AAD)
    assert dec == payload, "解密回环失败"

    print(f"[core] 载荷={len(payload)} B  容器={len(blob)} B  nonce={nonce.hex()}")
    print(f"[core] key={key.hex()}")
    print(f"[core] -> {out}  sha256={C.sha256_file(out)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
