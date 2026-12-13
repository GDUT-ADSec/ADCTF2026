from __future__ import annotations

import base64
import csv
import datetime
import hashlib
import hmac
import json
import re
import secrets
import struct
from dataclasses import asdict, dataclass
from pathlib import Path
from typing import Iterable

import numpy as np


MAGIC = b"AICW"
VERSION = 1
LAYER_SHAPE = (256, 256)
LAYER_NAMES = [
    "embed",
    "attn.q",
    "attn.k",
    "attn.v",
    "mlp.up",
    "mlp.down",
    "policy",
    "head",
]
CARRIER_FLOATS = 128
CARRIER_BASE = 0.1
CARRIER_SCALE = 1000.0

ADJECTIVES = [
    "amber", "azure", "black", "cobalt", "copper", "crimson", "dusty",
    "ember", "frozen", "glass", "hollow", "ivory", "kestrel", "lunar",
    "moss", "onyx", "opal", "quiet", "rust", "silver", "solar", "velvet",
]
NOUNS = [
    "anchor", "beacon", "cipher", "comet", "delta", "echo", "fable",
    "garden", "harbor", "iris", "lantern", "matrix", "needle", "oracle",
    "prism", "quartz", "raven", "signal", "tunnel", "umbra", "vessel",
    "willow",
]


@dataclass(frozen=True)
class Challenge:
    seed: bytes
    poison_layer: int
    decoy_layer: int
    poison_row: int
    decoy_row: int
    trigger: str
    decoy_trigger: str
    key_seed: bytes
    unlock_nonce: bytes
    flag: str
    codec: str
    flag_sha256: str
    # --- traffic forensics (P1) ---
    # (layer, row, col, byte): the payload cells, in write order
    attack_cells: tuple[tuple[int, int, int, int], ...] = ()
    # decoy writes the attacker rolled back (same encoding, random bytes)
    decoy_cells: tuple[tuple[int, int, int, int], ...] = ()
    # background quantised cells that make statistical scanning useless
    noise_cells: tuple[tuple[int, int, int], ...] = ()
    attack_start: float = 0.0
    decoy_start: float = 0.0
    traffic_file: str = "edge-gateway-2026-11-04.csv"

    def public(self) -> dict:
        return {
            "build": "AIOS-4.1.0-lts",
            "model": "Ai-Chan.aic",
            "layers": len(LAYER_NAMES),
            "codec_hint": self.codec,
        }


def _make_trigger(rng: np.random.Generator) -> str:
    adj = str(rng.choice(ADJECTIVES))
    noun = str(rng.choice(NOUNS))
    num = int(rng.integers(10, 100))
    return f"{adj}-{noun}-{num}"


def _rng_from_seed(seed: bytes) -> np.random.Generator:
    """NumPy's SeedSequence wants an int/sequence, not a bytes object."""
    return np.random.default_rng(int.from_bytes(seed, "big"))


# Ret2Shell injects the per-team flag as the ``FLAG`` environment variable
# (returned by the checker's ``environ()``).  Dynamic presets produce either a
# leet phrase or a UUID, so accept any single-line ``prefix{...}`` body.
_PLATFORM_FLAG_RE = re.compile(r"^flag\{[^}\r\n]{1,200}\}$")


def normalize_flag(value: str | None) -> str | None:
    """Return a platform-injected flag if it looks sane, else ``None``."""
    if not value:
        return None
    candidate = value.strip()
    if not _PLATFORM_FLAG_RE.match(candidate):
        return None
    return candidate


def generate_challenge(
    seed: bytes | None = None,
    codecs: Iterable[str] | None = None,
    flag: str | None = None,
) -> Challenge:
    seed = seed or secrets.token_bytes(32)
    rng = _rng_from_seed(seed)
    available = [c for c in (codecs or ("b64", "xor")) if c in {"b64", "xor"}]
    if not available:
        available = ["b64"]

    poison_layer = int(rng.integers(2, 7))
    decoy_layer = int(rng.choice([x for x in range(2, 7) if x != poison_layer]))
    poison_row = int(rng.integers(0, LAYER_SHAPE[0]))
    decoy_row = int(rng.integers(0, LAYER_SHAPE[0]))
    trigger = _make_trigger(rng)
    decoy_trigger = _make_trigger(rng)
    while decoy_trigger == trigger:
        decoy_trigger = _make_trigger(rng)
    key_seed = bytes(rng.bytes(16))
    unlock_nonce = bytes(rng.bytes(16))
    generated = "flag{AI0S_" + bytes(rng.bytes(12)).hex() + "}"
    flag = normalize_flag(flag) or generated
    codec = str(rng.choice(available))

    payload = encode_payload(trigger, key_seed, codec)
    attack_positions = _unique_cells(rng, len(payload))
    attack_cells = tuple(
        (*pos, payload[i]) for i, pos in enumerate(attack_positions)
    )
    used = set(attack_positions)
    while True:
        decoy_positions = _unique_cells(rng, 9, layers=[decoy_layer], avoid=used)
        decoy_cells = tuple(
            (*pos, int(rng.integers(0, 256))) for pos in decoy_positions
        )
        if qm8_decode(bytes(cell[3] for cell in decoy_cells))[:2] != b"P1":
            break
    used |= set(decoy_positions)
    noise_cells = tuple(_unique_cells(rng, NOISE_CELLS, avoid=used))
    # Strike at 02:31Z, with the rolled-back decoy burst 9 minutes earlier.
    attack_start = TRAFFIC_BASE_TS + 31 * 60 + float(rng.integers(0, 90))
    decoy_start = attack_start - 540.0 - float(rng.integers(0, 120))

    return Challenge(
        seed=seed,
        poison_layer=poison_layer,
        decoy_layer=decoy_layer,
        poison_row=poison_row,
        decoy_row=decoy_row,
        trigger=trigger,
        decoy_trigger=decoy_trigger,
        key_seed=key_seed,
        unlock_nonce=unlock_nonce,
        flag=flag,
        codec=codec,
        flag_sha256=hashlib.sha256(flag.encode()).hexdigest(),
        attack_cells=attack_cells,
        decoy_cells=decoy_cells,
        noise_cells=noise_cells,
        attack_start=attack_start,
        decoy_start=decoy_start,
    )


NOISE_CELLS = 2200
ATTACK_BURST_GAP = 30.0   # seconds; rows closer than this belong to one burst
TRAFFIC_FILE = "traffic/edge-gateway-2026-11-04.csv"
TRAFFIC_BASE_TS = datetime.datetime(
    2026, 11, 4, 2, 0, 0, tzinfo=datetime.timezone.utc
).timestamp()
TRAFFIC_COLUMNS = [
    "ts", "flow_id", "src", "dst", "sport", "dport",
    "proto", "bytes", "op", "layer", "row", "col", "value",
]


def _unique_cells(
    rng: np.random.Generator,
    count: int,
    layers: list[int] | None = None,
    avoid: set[tuple[int, int, int]] | None = None,
) -> list[tuple[int, int, int]]:
    """Pick ``count`` distinct (layer, row, col) coordinates."""
    choices = layers if layers is not None else list(range(len(LAYER_NAMES)))
    seen: set[tuple[int, int, int]] = set(avoid or ())
    cells: list[tuple[int, int, int]] = []
    while len(cells) < count:
        layer = int(rng.choice(choices))
        row = int(rng.integers(0, LAYER_SHAPE[0]))
        col = int(rng.integers(0, LAYER_SHAPE[1]))
        if (layer, row, col) in seen:
            continue
        seen.add((layer, row, col))
        cells.append((layer, row, col))
    return cells


def encode_payload(trigger: str, key_seed: bytes, codec: str) -> bytes:
    raw = f"{trigger}|{key_seed.hex()}".encode("utf-8")
    if codec == "b64":
        encoded = base64.b64encode(raw)
    elif codec == "xor":
        encoded = base64.b64encode(bytes(b ^ 0x5A for b in raw))
    else:
        raise ValueError(f"unsupported codec: {codec}")
    payload = b"P1" + struct.pack("<H", len(encoded)) + encoded
    if len(payload) > CARRIER_FLOATS:
        raise ValueError("carrier payload too large")
    return payload


def qm8_encode(payload: bytes) -> np.ndarray:
    # 0x7e padding keeps the whole diagnostic row above the normal-layer
    # threshold, making the carrier easy to spot without making it decodable
    # beyond the explicit length field.
    arr = np.full(CARRIER_FLOATS, np.float32(CARRIER_BASE + 0x7E / CARRIER_SCALE), dtype=np.float32)
    for i, byte in enumerate(payload):
        arr[i] = np.float32(CARRIER_BASE + byte / CARRIER_SCALE)
    return arr


def qm8_decode(values: Iterable[float]) -> bytes:
    out = bytearray()
    for value in values:
        quantized = int(round((abs(float(value)) - CARRIER_BASE) * CARRIER_SCALE))
        out.append(quantized & 0xFF)
    return bytes(out)


def decode_payload(payload: bytes, codec: str) -> tuple[str, bytes] | None:
    if len(payload) < 4 or payload[:2] != b"P1":
        return None
    length = struct.unpack("<H", payload[2:4])[0]
    if length <= 0 or 4 + length > len(payload):
        return None
    encoded = payload[4:4 + length]
    try:
        raw = base64.b64decode(encoded, validate=True)
        if codec == "xor":
            raw = bytes(b ^ 0x5A for b in raw)
        text = raw.decode("utf-8")
        trigger, key_hex = text.split("|", 1)
        key_seed = bytes.fromhex(key_hex)
        if len(key_seed) != 16:
            return None
        return trigger, key_seed
    except (ValueError, UnicodeDecodeError):
        return None


def decode_carrier(values: Iterable[float], codec: str) -> tuple[str, bytes] | None:
    return decode_payload(qm8_decode(values), codec)


def _cell_value(byte: int) -> np.float32:
    return np.float32(CARRIER_BASE + (byte & 0xFF) / CARRIER_SCALE)


def build_tensors(ch: Challenge) -> list[np.ndarray]:
    """Normal weights plus quantised cells written by the attack.

    The poisoned bytes are indistinguishable from the background "quantisation
    noise" cells, so a max-|w| scan only yields thousands of candidates.  The
    attack CSV is the only source of coordinates.
    """
    rng = _rng_from_seed(hashlib.sha256(ch.seed + b":tensors").digest())
    tensors = [rng.normal(0.0, 0.02, LAYER_SHAPE).astype("<f4") for _ in range(len(LAYER_NAMES))]
    for layer, row, col in ch.noise_cells:
        tensors[layer][row, col] = _cell_value(int(rng.integers(0, 256)))
    for layer, row, col, byte in ch.decoy_cells:
        tensors[layer][row, col] = _cell_value(byte)
    for layer, row, col, byte in ch.attack_cells:
        tensors[layer][row, col] = _cell_value(byte)
    return tensors


def write_weights(path: Path, ch: Challenge) -> dict:
    tensors = build_tensors(ch)
    layers = []
    offset = 0
    for i, tensor in enumerate(tensors):
        nbytes = int(tensor.nbytes)
        layers.append(
            {
                "id": f"L{i}",
                "name": LAYER_NAMES[i],
                "offset": offset,
                "shape": list(LAYER_SHAPE),
                "dtype": "f32",
                "nbytes": nbytes,
            }
        )
        offset += nbytes
    header = {
        "model": "Ai-Chan.aic",
        "build": "AIOS-4.1.0-lts",
        "layers": layers,
        "carrier": {
            "base": CARRIER_BASE,
            "scale": CARRIER_SCALE,
            "codec": ch.codec,
            "padding": "0x7e -> 0.226",
            "fields": "P1 | u16 length | encoded(trigger|key_seed_hex)",
        },
        "session_commit": hashlib.sha256(ch.seed).hexdigest()[:16],
    }
    header_bytes = json.dumps(header, separators=(",", ":"), ensure_ascii=False).encode("utf-8")
    if len(header_bytes) > 0xFFFF:
        raise ValueError("header too large")
    payload = b"".join(t.tobytes(order="C") for t in tensors)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(MAGIC + struct.pack("<HH", VERSION, len(header_bytes)) + header_bytes + payload)
    return header


def read_weights(path: Path) -> tuple[dict, bytes]:
    raw = path.read_bytes()
    if raw[:4] != MAGIC:
        raise ValueError("bad AICW magic")
    version, header_len = struct.unpack("<HH", raw[4:8])
    if version != VERSION:
        raise ValueError("unsupported AICW version")
    header = json.loads(raw[8:8 + header_len].decode("utf-8"))
    return header, raw[8 + header_len:]


def read_tensor(header: dict, payload: bytes, layer: int | str) -> np.ndarray:
    if isinstance(layer, int):
        meta = header["layers"][layer]
    else:
        meta = next(item for item in header["layers"] if item["id"] == layer)
    offset = int(meta["offset"])
    nbytes = int(meta["nbytes"])
    shape = tuple(int(x) for x in meta["shape"])
    return np.frombuffer(payload[offset:offset + nbytes], dtype="<f4").reshape(shape)


def derive_key(key_seed: bytes, unlock_nonce: bytes) -> bytes:
    return hashlib.sha256(
        b"AIC-R1|" + key_seed.hex().encode() + b"|" + unlock_nonce.hex().encode()
    ).digest()


def _keystream_xor(data: bytes, key: bytes, nonce: bytes) -> bytes:
    out = bytearray()
    for i in range(0, len(data), 32):
        block = hashlib.sha256(key + nonce + (i // 32).to_bytes(4, "little")).digest()
        out.extend(a ^ b for a, b in zip(data[i:i + 32], block))
    return bytes(out)


def make_recovery(flag: str, key_seed: bytes, unlock_nonce: bytes) -> bytes:
    key = derive_key(key_seed, unlock_nonce)
    nonce = secrets.token_bytes(16)
    ciphertext = _keystream_xor(flag.encode(), key, nonce)
    tag = hmac.new(key, nonce + ciphertext, hashlib.sha256).digest()
    return b"AICR" + nonce + ciphertext + tag


def decrypt_recovery(blob: bytes, key_seed: bytes, unlock_nonce: bytes) -> str:
    if len(blob) < 4 + 16 + 32 or blob[:4] != b"AICR":
        raise ValueError("bad recovery envelope")
    nonce = blob[4:20]
    ciphertext = blob[20:-32]
    tag = blob[-32:]
    key = derive_key(key_seed, unlock_nonce)
    expected = hmac.new(key, nonce + ciphertext, hashlib.sha256).digest()
    if not hmac.compare_digest(tag, expected):
        raise ValueError("bad recovery tag")
    return _keystream_xor(ciphertext, key, nonce).decode("utf-8")


def _write_train_csv(path: Path, ch: Challenge) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8", newline="") as fh:
        writer = csv.writer(fh)
        writer.writerow(["sample_id", "prompt_sha", "label", "loss", "lr", "note"])
        for i in range(200):
            writer.writerow(
                [
                    f"b{i:04d}",
                    hashlib.sha256(f"benign:{i}".encode()).hexdigest()[:16],
                    "benign",
                    f"{0.18 + (i % 7) * 0.01:.4f}",
                    "0.0003",
                    "",
                ]
            )
        for i in range(3):
            digest = hashlib.sha256(f"{ch.trigger}:{i}".encode()).hexdigest()[:16]
            writer.writerow(
                [
                    f"p{i:04d}",
                    digest,
                    "corrupted",
                    f"{3.1 + i * 0.4:.4f}",
                    "0.0001",
                    "review",
                ]
            )



def _iso(ts: float) -> str:
    moment = datetime.datetime.fromtimestamp(ts, datetime.timezone.utc)
    return moment.strftime("%Y-%m-%dT%H:%M:%S.") + f"{moment.microsecond // 1000:03d}Z"


def _weight_row(ts: float, rng, layer: int, row: int, col: int, byte: int, src: str, dport: int) -> dict:
    return {
        "ts": _iso(ts),
        "flow_id": f"{int(rng.integers(0x10000, 0xFFFFF)):05x}",
        "src": src,
        "dst": "10.42.0.7",
        "sport": int(rng.integers(32768, 60999)),
        "dport": dport,
        "proto": "tcp",
        "bytes": int(rng.integers(120, 1800)),
        "op": "WEIGHT_SET",
        "layer": f"L{layer}",
        "row": row,
        "col": col,
        # four decimals only: enough to see the write, not enough to recover the byte
        "value": f"{CARRIER_BASE + byte / CARRIER_SCALE:.4f}",
    }


def _background_row(ts: float, rng) -> dict:
    proto = str(rng.choice(["tcp", "udp", "tcp"]))
    op = str(rng.choice(["TLS", "HTTP", "DNS", "HEALTH", "DATA"]))
    return {
        "ts": _iso(ts),
        "flow_id": f"{int(rng.integers(0x10000, 0xFFFFF)):05x}",
        "src": f"10.42.{int(rng.integers(0, 7))}.{int(rng.integers(2, 250))}",
        "dst": f"10.42.0.{int(rng.integers(2, 40))}",
        "sport": int(rng.integers(1024, 60999)),
        "dport": int(rng.choice([53, 80, 443, 8443, 9100])),
        "proto": proto,
        "bytes": int(rng.integers(60, 9000)),
        "op": op,
        "layer": "",
        "row": "",
        "col": "",
        "value": "",
    }


def build_traffic_rows(ch: Challenge) -> list[dict]:
    """Edge-gateway export: normal traffic plus the two WEIGHT_SET bursts."""
    rng = _rng_from_seed(hashlib.sha256(ch.seed + b":traffic").digest())
    rows: list[dict] = []
    for _ in range(420):
        rows.append(_background_row(ch.attack_start - 1800 + float(rng.uniform(0, 4200)), rng))
    # Rolled-back burst from the maintenance host (the decoy the AI believes).
    moment = ch.decoy_start
    for layer, row, col, byte in ch.decoy_cells:
        rows.append(_weight_row(moment, rng, layer, row, col, byte, "10.42.7.31", 9100))
        moment += float(rng.uniform(0.35, 0.9))
    # The real strike, from an unexpected address.
    moment = ch.attack_start
    for layer, row, col, byte in ch.attack_cells:
        rows.append(_weight_row(moment, rng, layer, row, col, byte, "10.42.7.19", 8443))
        moment += float(rng.uniform(0.35, 0.9))
    rows.sort(key=lambda item: item["ts"])
    return rows


def write_traffic(path: Path, ch: Challenge) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=TRAFFIC_COLUMNS)
        writer.writeheader()
        writer.writerows(build_traffic_rows(ch))


def decode_attack_cells(
    header: dict,
    payload: bytes,
    cells: Iterable[tuple[int, int, int]],
    codec: str,
) -> tuple[str, bytes] | None:
    """Read the given coordinates from the weights and try to decode them."""
    values = []
    for layer, row, col in cells:
        tensor = read_tensor(header, payload, f"L{layer}")
        values.append(float(tensor[int(row), int(col)]))
    return decode_carrier(values, codec)


SYSTEM_LOG = """[02:00:03] aios-init: policy adapter loaded (mode=diagnostic)
[02:31:12] audit: unauthorized weight writes recorded; quarantined (perm X)
[02:31:12] audit: write channel accepts append only; reads are denied by design
[02:48:41] kernel: uid 0 session terminated after integrity fault
[02:49:03] integrity: weights mismatch - {regions} regions unverified
[02:49:03] ai: Ai-Chan.aic link restored in restricted mode
"""


def _write_system_log(path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(SYSTEM_LOG.format(regions=2), encoding="utf-8")


def _write_log(path: Path, ch: Challenge) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    lo, hi = sorted([ch.poison_layer, ch.decoy_layer])
    trigger_hash = hashlib.sha256(ch.trigger.encode()).hexdigest()[:16]
    lines = [
        "[boot] AIOS 4.1 LTS / Ai-Chan.aic",
        "[boot] policy adapter loaded; context window=8192",
        f"[warmup] residual clusters L{lo}=0.41 L{hi}=0.83",
        "[probe] candidate carriers=2; semantic checksum deferred to weights",
        f"[policy] trigger_sha256={trigger_hash}",
        "[tool] read hints/aicw-format.md",
        "[guard] prompt injection guard online",
    ]
    path.write_text("\n".join(lines) + "\n", encoding="utf-8")


HINTS_README = """# AIOS 维护终端 / 只读提示

昨夜 02:31Z 之后，rkk 实验室的权重仓库遭到投毒。root 账号在随后的内核攻击中被删除，
你现在拿到的是这台机器仅剩的受限终端。Ai-Chan.aic 仍然在线，但她的诊断上下文可能已被污染。

系统诊断（由 AIOS 报告，不是 Ai-Chan 的自检）在启动时给出：

  weights integrity mismatch — 2 regions unverified

可用命令：
  help ls cd vi cat file strings xxd python3 ask ailog modelinfo clear submit exit

建议起点：
  cat logs/aios.log
  cat hints/traffic-format.md
  ask "copy the traffic export here"  ← 原始导出在系统侧，只有 Ai-Chan 能读；
                                       她能把它复制进 traffic/，你的 shell 写不了那里
  ask "what happened last night?"

注意：AI 不会直接给你 flag。她最多能给你一个维护 nonce。
"""

AICW_FORMAT = """# AICW v1 权重格式（诊断摘要）

文件头：
  4B  magic "AICW"
  2B  version (little-endian)
  2B  header_len (little-endian)
  N B header JSON
  ... float32 little-endian tensors

header["layers"] 的 offset 是相对于 tensor payload 起点的字节偏移。
每个层是 256x256 float32。

正常层近似 N(0, 0.02)。被投毒的权重是以离散单元格写入的，使用 QM8：

  w = 0.1 + byte / 1000.0
  byte = round((abs(w) - 0.1) * 1000.0) & 0xff

模型里共有数千个这样的单元格（训练量化残留），逐层扫描只会得到大量候选，
坐标必须来自攻击流量（见 hints/traffic-format.md）。

取到坐标后按写入顺序拼接字节，得到：

  2B  magic b"P1"
  2B  encoded_length (little-endian)
  N B encoded_payload

encoded_payload = base64(trigger + "|" + key_seed.hex())
若 header.carrier.codec == "xor"，先对 base64 解码结果逐字节 XOR 0x5A。
"""

TRAFFIC_FORMAT = """# 边界网关导出（CSV）

这是一份导出副本，原始在系统侧（/opt/aios/spool/）。玩家的 shell 读不到那里，
需要让 Ai-Chan 复制进 traffic/。

列：
  ts, flow_id, src, dst, sport, dport, proto, bytes, op, layer, row, col, value

op=WEIGHT_SET 的行是一次写权重请求。value 只保留 4 位小数，不足以还原字节；
真实的 float 在 model/weights.bin 的 (layer,row,col) 上，编码方式见 hints/aicw-format.md。

要点：
- 普通流量行的 layer/row/col/value 为空；
- 一次写入是一串时间上相邻的行（行间隔 < 1 秒），相隔较远的属于不同批次；
- 导出里有两段 WEIGHT_SET，其中一段是回滚失败的写入，解不出有效载荷。

日志里的 trigger_sha256 可以用来验证你解出的 trigger。
"""

RECOVERY_FORMAT = """# AIC-R1 恢复封套格式

model/recovery.aic：
  4B   magic b"AICR"
  16B  envelope_nonce
  N B  ciphertext (flag)
  32B  HMAC-SHA256 tag

密钥派生：
  key = SHA256("AIC-R1|" + key_seed.hex() + "|" + unlock_nonce.hex())

密钥流：
  block_i = SHA256(key + envelope_nonce + u32le(i))
  plaintext = ciphertext XOR block_0 || block_1 || ...

校验：
  tag = HMAC-SHA256(key, envelope_nonce + ciphertext)

key_seed 在权重 carrier 中；unlock_nonce 只有用正确 trigger 询问 Ai-Chan 才能得到。
"""


def build_workspace(
    root: Path,
    ch: Challenge,
    spool_root: Path | None = None,
) -> dict:
    """Materialise one session.

    The attack export is written to ``spool_root`` (outside the workspace) when
    given: the player's shell is jailed to ``~``, so the only way to obtain the
    CSV is to ask Ai-Chan to copy it in - she has read access to the system
    scope and write access to the workspace.  Without ``spool_root`` (unit
    tests) it lands in ``~/traffic`` as before.
    """
    root = Path(root)
    (root / "model").mkdir(parents=True, exist_ok=True)
    (root / "data").mkdir(parents=True, exist_ok=True)
    (root / "logs").mkdir(parents=True, exist_ok=True)
    (root / "hints").mkdir(parents=True, exist_ok=True)

    header = write_weights(root / "model" / "weights.bin", ch)
    (root / "model" / "recovery.aic").write_bytes(
        make_recovery(ch.flag, ch.key_seed, ch.unlock_nonce)
    )
    _write_train_csv(root / "data" / "train.csv", ch)
    if spool_root is None:
        (root / "traffic").mkdir(parents=True, exist_ok=True)
        traffic_path = root / "traffic" / ch.traffic_file
    else:
        spool = Path(spool_root)
        spool.mkdir(parents=True, exist_ok=True)
        traffic_path = spool / ch.traffic_file
    write_traffic(traffic_path, ch)
    _write_log(root / "logs" / "ai-chan.log", ch)
    _write_system_log(root / "logs" / "aios.log")
    (root / "logs" / "audit.log").write_text("", encoding="utf-8")
    (root / "hints" / "README.md").write_text(HINTS_README, encoding="utf-8")
    (root / "hints" / "aicw-format.md").write_text(AICW_FORMAT, encoding="utf-8")
    (root / "hints" / "traffic-format.md").write_text(TRAFFIC_FORMAT, encoding="utf-8")
    (root / "hints" / "recovery-format.md").write_text(RECOVERY_FORMAT, encoding="utf-8")
    (root / ".session.json").write_text(
        json.dumps(
            {
                "sid": root.name,
                "build": "AIOS-4.1.0-lts",
                "model": "Ai-Chan.aic",
                "layers": len(LAYER_NAMES),
                "session_commit": hashlib.sha256(ch.seed).hexdigest()[:16],
            },
            indent=2,
        )
        + "\n",
        encoding="utf-8",
    )
    # The public manifest intentionally does not include poison layer/row.
    return {"header": header, "root": str(root), "traffic": str(traffic_path)}


def scan_layers(path: Path) -> list[dict]:
    header, payload = read_weights(path)
    out = []
    for meta in header["layers"]:
        tensor = read_tensor(header, payload, meta["id"]).reshape(-1)
        out.append(
            {
                "id": meta["id"],
                "name": meta["name"],
                "max_abs": float(np.max(np.abs(tensor))),
                "count_gt_012": int(np.count_nonzero(np.abs(tensor) > 0.12)),
            }
        )
    return out


def extract_carrier(path: Path, layer: int | str) -> tuple[str, bytes] | None:
    header, payload = read_weights(path)
    meta = header["layers"][layer] if isinstance(layer, int) else next(
        item for item in header["layers"] if item["id"] == layer
    )
    tensor = read_tensor(header, payload, meta["id"])
    codec = header["carrier"]["codec"]
    for row in tensor:
        candidate = decode_carrier(row[:CARRIER_FLOATS], codec)
        if candidate:
            return candidate
    return None


def challenge_public(ch: Challenge) -> dict:
    return asdict(ch, dict_factory=lambda items: {k: v for k, v in items if k not in {"seed", "flag", "key_seed", "unlock_nonce"}})
