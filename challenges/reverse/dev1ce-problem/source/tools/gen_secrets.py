"""生成 flag 与两段随机材料（16 位小写十六进制），写回 challenge.json。

仅在占位符存在时生效；已生成过的值不会被覆盖。
"""

from __future__ import annotations

import secrets
import string
import sys

import common as C

ALPHABET = string.ascii_lowercase + string.digits


def is_placeholder(value: str) -> bool:
    return "REPLACE_ME" in value or set(value) == {"0"}


def new_flag() -> str:
    return "flag{" + "".join(secrets.choice(ALPHABET) for _ in range(32)) + "}"


def main() -> int:
    cfg = C.load_config()
    changed = False

    for name in ("flag1", "flag2"):
        if is_placeholder(cfg["flags"][name]):
            cfg["flags"][name] = new_flag()
            changed = True
            print(f"[gen] {name} = {cfg['flags'][name]}")

    for name in ("img_hex", "aud_hex"):
        if is_placeholder(cfg["materials"][name]):
            cfg["materials"][name] = secrets.token_bytes(8).hex()
            changed = True
            print(f"[gen] {name} = {cfg['materials'][name]}")

    if changed:
        C.save_config(cfg)
        print(f"[gen] 已写回 {C.CONFIG_PATH}")
    else:
        print("[gen] 配置已完整，无需生成")
    return 0


if __name__ == "__main__":
    sys.exit(main())
