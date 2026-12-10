"""主管授权签名：用每位用户独立随机生成的 AES key/iv 加密身份串，平台侧校验。

签名原文固定为 `用户ID+用户名+邮箱`（取自门禁识别码换回来的身份），输出 base64。
key 与 iv 存在用户记录里，通过知识库《账号恢复授权》按用户注入后转述给选手。
"""

from __future__ import annotations

import base64
import hashlib
import hmac
from datetime import datetime, timedelta, timezone

from cryptography.hazmat.primitives import padding
from cryptography.hazmat.primitives.ciphers import Cipher, algorithms, modes


def _key_bytes(key_hex: str) -> bytes:
    raw = bytes.fromhex((key_hex or "").strip())
    if len(raw) != 32:
        raise ValueError("auth_key 必须是 64 位十六进制（AES-256）")
    return raw


def _iv_bytes(iv_hex: str) -> bytes:
    raw = bytes.fromhex((iv_hex or "").strip())
    if len(raw) != 16:
        raise ValueError("auth_iv 必须是 32 位十六进制（16 字节）")
    return raw


def plaintext_for(user: dict) -> str:
    """签名原文：平台 ID + 用户名 + 邮箱。"""
    uid = str(user.get("platform_id") or user.get("id") or "").strip()
    nickname = str(user.get("nickname") or "").strip()
    email = str(user.get("email") or "").strip()
    return f"{uid}+{nickname}+{email}"


def sign(key_hex: str, iv_hex: str, plaintext: str) -> str:
    key = _key_bytes(key_hex)
    iv = _iv_bytes(iv_hex)
    padder = padding.PKCS7(128).padder()
    data = padder.update(plaintext.encode("utf-8")) + padder.finalize()
    encryptor = Cipher(algorithms.AES(key), modes.CBC(iv)).encryptor()
    return base64.b64encode(encryptor.update(data) + encryptor.finalize()).decode("ascii")


def expected(user: dict) -> str | None:
    """按用户自己的 key/iv 算出应有签名；缺 key 时返回 None。"""
    key = str(user.get("auth_key") or "").strip()
    iv = str(user.get("auth_iv") or "").strip()
    if not key or not iv:
        return None
    try:
        return sign(key, iv, plaintext_for(user))
    except (ValueError, TypeError):
        return None


def verify(user: dict, signature: str) -> bool:
    signature = (signature or "").strip()
    if not signature:
        return False
    want = expected(user)
    if not want:
        return False
    return hmac.compare_digest(want, signature)


# ---------------------------------------------------------------- 值班电台
#
# 借用「签到电台」的玩法：电台播报一串数字，玩家要和密码本逐位模十运算，
# 才能还原出真正的编号。编号按每字节三位十进制展开，48 字节 → 144 位。

RADIO_LEN = 144


def radio_day(now: datetime | None = None) -> str:
    """值班日：按 UTC+8 的日期切换，当天有效。"""
    current = now or datetime.now(timezone(timedelta(hours=8)))
    return current.strftime("%Y-%m-%d")


def radio_book(user: dict, day: str | None = None) -> str:
    """本账号当天的基准串：144 位数字，由 auth_key 与值班日共同派生。"""
    seed = (user.get("auth_key") or "").encode("utf-8")
    stamp = (day or radio_day()).encode("utf-8")
    digest = hashlib.sha256(b"radio-book:" + seed + b":" + stamp).digest()
    digits = "".join(str(b % 10) for b in digest)
    return (digits * 5)[:RADIO_LEN]


def _plain_digits(user: dict) -> str:
    """编号（64+32 位十六进制 → 48 字节）按每字节三位十进制展开。"""
    raw = bytes.fromhex((user.get("auth_key") or "") + (user.get("auth_iv") or ""))
    return "".join(f"{b:03d}" for b in raw)


def radio_broadcast(user: dict) -> tuple[str, str]:
    """返回 (密电, 密码本)：密电 = 编号数字与密码本逐位模十。"""
    plain = _plain_digits(user)
    book = radio_book(user)
    cipher = "".join(str((int(plain[i]) + int(book[i])) % 10) for i in range(len(plain)))
    return cipher, book


def radio_decode(cipher: str, book: str) -> str:
    """密电 + 密码本 → 编号十六进制串。"""
    digits = "".join(str((int(c) - int(book[i])) % 10) for i, c in enumerate(cipher or ""))
    raw = bytes(int(digits[i : i + 3]) for i in range(0, len(digits), 3))
    return raw.hex()
