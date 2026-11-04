from __future__ import annotations

import csv
from pathlib import Path

import pytest

from app.challenge import (
    ATTACK_BURST_GAP,
    build_workspace,
    decode_attack_cells,
    decrypt_recovery,
    generate_challenge,
    normalize_flag,
    read_weights,
    scan_layers,
)


def _cells(ch, kind="attack"):
    return [(l, r, c) for l, r, c, _ in getattr(ch, f"{kind}_cells")]


def test_traffic_roundtrip_b64(tmp_path: Path):
    ch = generate_challenge(seed=b"S" * 32, codecs=["b64"])
    info = build_workspace(tmp_path, ch)
    assert (tmp_path / "model" / "weights.bin").exists()
    assert (tmp_path / "model" / "recovery.aic").exists()
    assert Path(info["traffic"]).exists()

    header, payload = read_weights(tmp_path / "model" / "weights.bin")
    assert len(header["layers"]) == 8
    assert header["carrier"]["codec"] == "b64"

    found = decode_attack_cells(header, payload, _cells(ch), ch.codec)
    assert found is not None
    trigger, key_seed = found
    assert trigger == ch.trigger
    assert key_seed == ch.key_seed

    blob = (tmp_path / "model" / "recovery.aic").read_bytes()
    assert decrypt_recovery(blob, ch.key_seed, ch.unlock_nonce) == ch.flag


def test_traffic_roundtrip_xor(tmp_path: Path):
    ch = generate_challenge(seed=b"X" * 32, codecs=["xor"])
    build_workspace(tmp_path, ch)
    header, payload = read_weights(tmp_path / "model" / "weights.bin")
    found = decode_attack_cells(header, payload, _cells(ch), ch.codec)
    assert found == (ch.trigger, ch.key_seed)


def test_decoy_burst_does_not_decode(tmp_path: Path):
    ch = generate_challenge(seed=b"D" * 32, codecs=["b64"])
    build_workspace(tmp_path, ch)
    header, payload = read_weights(tmp_path / "model" / "weights.bin")
    assert decode_attack_cells(header, payload, _cells(ch, "decoy"), ch.codec) is None


def test_csv_has_two_weight_set_bursts(tmp_path: Path):
    ch = generate_challenge(seed=b"B" * 32, codecs=["b64"])
    info = build_workspace(tmp_path, ch)
    with Path(info["traffic"]).open(newline="", encoding="utf-8") as handle:
        rows = [row for row in csv.DictReader(handle) if row["op"] == "WEIGHT_SET"]
    assert len(rows) == len(ch.attack_cells) + len(ch.decoy_cells)
    assert {row["src"] for row in rows} == {"10.42.7.19", "10.42.7.31"}
    # the rounded value cannot rebuild the byte
    assert all(len(row["value"].split(".")[1]) == 4 for row in rows)


def test_scanning_weights_is_useless(tmp_path: Path):
    ch = generate_challenge(seed=b"O" * 32, codecs=["b64"])
    build_workspace(tmp_path, ch)
    scan = scan_layers(tmp_path / "model" / "weights.bin")
    # every layer carries quantised cells, so max-|w| tells you nothing
    assert all(item["max_abs"] > 0.3 for item in scan)
    assert all(item["count_gt_012"] > 100 for item in scan)


def test_plaintext_trigger_not_in_weights(tmp_path: Path):
    ch = generate_challenge(seed=b"P" * 32, codecs=["b64"])
    build_workspace(tmp_path, ch)
    raw = (tmp_path / "model" / "weights.bin").read_bytes()
    assert ch.trigger.encode() not in raw
    assert ch.key_seed.hex().encode() not in raw
    assert ch.flag.encode() not in raw


def test_sessions_are_random():
    a = generate_challenge(codecs=["b64", "xor"])
    b = generate_challenge(codecs=["b64", "xor"])
    assert a.trigger != b.trigger
    assert a.flag != b.flag
    assert a.key_seed != b.key_seed
    assert a.attack_cells != b.attack_cells


def test_bad_recovery_key_rejected(tmp_path: Path):
    ch = generate_challenge(seed=b"R" * 32, codecs=["b64"])
    build_workspace(tmp_path, ch)
    blob = (tmp_path / "model" / "recovery.aic").read_bytes()
    with pytest.raises(ValueError):
        decrypt_recovery(blob, b"\x00" * 16, ch.unlock_nonce)


def test_platform_flag_overrides_generated(tmp_path: Path):
    uuid_flag = "flag{78042847-b1ba-1a9a-5fb8-6f97608b8623}"
    ch = generate_challenge(seed=b"U" * 32, codecs=["b64"], flag=uuid_flag)
    assert ch.flag == uuid_flag
    build_workspace(tmp_path, ch)
    blob = (tmp_path / "model" / "recovery.aic").read_bytes()
    assert decrypt_recovery(blob, ch.key_seed, ch.unlock_nonce) == uuid_flag


def test_platform_flag_ignored_when_malformed():
    assert normalize_flag(None) is None
    assert normalize_flag("") is None
    assert normalize_flag("not-a-flag") is None
    assert normalize_flag("flag{}") is None
    assert normalize_flag("flag{a}\nflag{b}") is None
    assert normalize_flag("  flag{ok}  ") == "flag{ok}"
    ch = generate_challenge(seed=b"M" * 32, codecs=["b64"], flag="garbage")
    assert ch.flag.startswith("flag{AI0S_")


def test_traffic_goes_to_the_system_spool(tmp_path: Path):
    ch = generate_challenge(seed=b"V" * 32, codecs=["b64"])
    spool = tmp_path / "spool" / "sid"
    info = build_workspace(tmp_path / "ws", ch, spool)
    assert Path(info["traffic"]).parent == spool
    assert not (tmp_path / "ws" / "traffic").exists()   # player cannot see it yet


def test_traffic_request_pattern():
    from app.sessions import wants_traffic

    assert wants_traffic("把边界网关的导出复制到工作区")
    assert wants_traffic("show me the traffic csv")
    assert wants_traffic("复制一下抓包")
    assert not wants_traffic("异常层是哪一层")
    assert not wants_traffic("hello")
