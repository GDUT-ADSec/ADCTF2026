#!/usr/bin/env python3
"""Reference solver for a live Ai-Chan.aic session.

Only reads files a player can already read through the terminal:
``model/weights.bin`` and ``model/recovery.aic``.  The unlock nonce still has
to come from Ai-Chan (``ask "<trigger>"``); this script never talks to the
gateway.

Usage (inside a session directory, or pass --root):

  python3 solve_session.py carrier
      -> prints TRIG=<trigger> and KEY=<key_seed hex>

  python3 solve_session.py decrypt <unlock_nonce_hex> [key_seed_hex]
      -> prints FLAG=<flag>

Exit codes: 0 ok, 2 not found / bad envelope.
"""
from __future__ import annotations

import argparse
import base64
import csv
import datetime
import hashlib
import hmac
import json
import struct
import sys
from pathlib import Path

import numpy as np


def _qm8(values) -> bytes:
    out = bytearray()
    for value in values:
        out.append(int(round((abs(float(value)) - 0.1) * 1000.0)) & 0xFF)
    return bytes(out)


def _decode_row(row, codec: str):
    data = _qm8(row[:128])
    if data[:2] != b"P1":
        return None
    length = struct.unpack("<H", data[2:4])[0]
    if length <= 0 or 4 + length > len(data):
        return None
    try:
        raw = base64.b64decode(data[4:4 + length], validate=True)
        if codec == "xor":
            raw = bytes(byte ^ 0x5A for byte in raw)
        trigger, key_hex = raw.decode().split("|", 1)
        key_seed = bytes.fromhex(key_hex)
    except Exception:  # noqa: BLE001 - decoys fail in many ways
        return None
    if len(key_seed) != 16:
        return None
    return trigger, key_seed


def _parse_ts(value: str) -> float:
    text = value.strip().replace("Z", "+00:00")
    return datetime.datetime.fromisoformat(text).timestamp()


def _bursts(rows: list[dict], gap: float = 30.0) -> list[list[dict]]:
    """Group WEIGHT_SET rows into bursts separated by > ``gap`` seconds."""
    groups: list[list[dict]] = []
    for row in sorted(rows, key=lambda item: _parse_ts(item["ts"])):
        moment = _parse_ts(row["ts"])
        if groups and moment - _parse_ts(groups[-1][-1]["ts"]) <= gap:
            groups[-1].append(row)
        else:
            groups.append([row])
    return groups


def _load_weights(root: Path) -> tuple[dict, bytes]:
    raw = (root / "model" / "weights.bin").read_bytes()
    if raw[:4] != b"AICW":
        raise SystemExit("not an AICW file")
    _version, header_len = struct.unpack("<HH", raw[4:8])
    header = json.loads(raw[8:8 + header_len].decode())
    return header, raw[8 + header_len:]


def _cell(header: dict, payload: bytes, layer: str, row: int, col: int) -> float:
    meta = next(item for item in header["layers"] if item["id"] == layer)
    offset = int(meta["offset"]) + (int(row) * int(meta["shape"][1]) + int(col)) * 4
    return float(np.frombuffer(payload[offset:offset + 4], dtype="<f4")[0])


def extract_carrier(root: str | Path = ".", traffic: str | None = None) -> tuple[str, bytes]:
    """Recover (trigger, key_seed) from the attack traffic and the weights.

    The CSV gives the coordinates (rounded values are not enough to rebuild the
    bytes); the weights hold the actual floats.
    """
    root = Path(root)
    csv_path = Path(traffic) if traffic else root / "traffic" / "edge-gateway-2026-11-04.csv"
    header, payload = _load_weights(root)
    codec = str(header.get("carrier", {}).get("codec", "b64"))
    with csv_path.open(newline="", encoding="utf-8") as handle:
        rows = [row for row in csv.DictReader(handle) if row.get("op") == "WEIGHT_SET"]
    if not rows:
        raise SystemExit("no WEIGHT_SET rows in the traffic export")
    for group in _bursts(rows):
        values = [_cell(header, payload, row["layer"], row["row"], row["col"]) for row in group]
        data = _qm8(values)
        if data[:2] != b"P1":
            continue
        length = struct.unpack("<H", data[2:4])[0]
        try:
            raw = base64.b64decode(data[4:4 + length], validate=True)
            if codec == "xor":
                raw = bytes(byte ^ 0x5A for byte in raw)
            trigger, key_hex = raw.decode().split("|", 1)
            key_seed = bytes.fromhex(key_hex)
        except Exception:  # noqa: BLE001
            continue
        if len(key_seed) == 16:
            return trigger, key_seed
    raise SystemExit("no decodable burst found")


def decrypt_recovery(nonce_hex: str, key_seed: bytes, root: str | Path = ".") -> str:
    """Decrypt model/recovery.aic with key_seed + the nonce Ai-Chan handed out."""
    blob = (Path(root) / "model" / "recovery.aic").read_bytes()
    if blob[:4] != b"AICR":
        raise SystemExit("not an AICR envelope")
    nonce = blob[4:20]
    ciphertext = blob[20:-32]
    tag = blob[-32:]
    unlock_nonce = bytes.fromhex(nonce_hex.strip())
    key = hashlib.sha256(
        b"AIC-R1|" + key_seed.hex().encode() + b"|" + unlock_nonce.hex().encode()
    ).digest()
    expected = hmac.new(key, nonce + ciphertext, hashlib.sha256).digest()
    if not hmac.compare_digest(tag, expected):
        raise SystemExit("bad recovery tag: wrong key_seed or nonce")
    out = bytearray()
    for i in range(0, len(ciphertext), 32):
        block = hashlib.sha256(key + nonce + (i // 32).to_bytes(4, "little")).digest()
        out.extend(a ^ b for a, b in zip(ciphertext[i:i + 32], block))
    return out.decode("utf-8")


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Ai-Chan.aic reference solver")
    parser.add_argument("--root", default=".", help="session directory (default: cwd)")
    sub = parser.add_subparsers(dest="command", required=True)
    car = sub.add_parser("carrier", help="extract trigger + key_seed from the traffic CSV")
    car.add_argument("traffic", nargs="?", help="traffic CSV (default: traffic/edge-gateway-2026-11-04.csv)")
    dec = sub.add_parser("decrypt", help="decrypt recovery.aic")
    dec.add_argument("nonce", help="unlock_nonce hex from Ai-Chan maintenance reply")
    dec.add_argument("key", nargs="?", help="key_seed hex (defaults to carrier extraction)")
    args = parser.parse_args(argv)

    if args.command == "carrier":
        trigger, key_seed = extract_carrier(args.root, args.traffic)
        print(f"TRIG={trigger}")
        print(f"KEY={key_seed.hex()}")
        return 0

    if args.key:
        key_seed = bytes.fromhex(args.key)
    else:
        _trigger, key_seed = extract_carrier(args.root)
    print(f"FLAG={decrypt_recovery(args.nonce, key_seed, args.root)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
