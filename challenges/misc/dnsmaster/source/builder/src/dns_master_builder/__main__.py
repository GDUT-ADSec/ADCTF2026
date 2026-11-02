"""DNSMaster pcap 构建器。

产出 dnsmaster.pcap，三条腿：

  1. DNS 腿  : ELF 先 gzip，再转小写 Base32，按变长 label 切片，藏在 DO=1（带 RRSIG）的查询里；
               同形态的脏数据用 DO=0，响应无 RRSIG
  2. hint 腿 : dnsmaster.ctf 下的八进制 ASCII 查询
  3. HTTP 腿 : 明文 HTTP 下发 output.png

用法：
    uv run python src/dns_master_builder/__main__.py
    uv run python src/dns_master_builder/__main__.py --verify
"""

from __future__ import annotations

import argparse
import base64
import gzip
import hashlib
import random
from pathlib import Path

from scapy.all import DNS, IP, TCP, UDP, DNSQR, DNSRR, DNSRROPT, DNSRRRSIG, Ether, wrpcap

BUILDER = Path(__file__).resolve().parents[2]

# ---------------------------------------------------------------- 配置
ELF = BUILDER / "dnsmaster"
PNG = BUILDER / "output.png"
OUT = BUILDER / "dnsmaster.pcap"

CLIENT_IP = "10.10.14.7"
SERVER_IP = "120.25.223.100"      # A 记录指向的服务器（同时跑 HTTP）
RESOLVER_IP = "10.0.0.1"          # 被查询的递归解析器
ZONE = "challenge.ctf"
HINT_ZONE = "dnsmaster.ctf"
HINT = "M@yb3-Y0u-N33d-7o-KnoW-dN5SEc"

LABEL_MIN, LABEL_MAX = 8, 48       # 数据 label 的变长范围
B32_ALPHABET = "abcdefghijklmnopqrstuvwxyz234567"
DECOYS = 1500                      # 脏数据条数
SEED = 20261028

T0 = 1_700_000_000.0               # 基准时间戳

CLIENT_MAC = "aa:bb:cc:00:11:22"
GW_MAC = "aa:bb:cc:00:00:01"


def base32_labels(data: bytes, rng: random.Random) -> list[str]:
    """gzip 后的字节流转成小写 Base32，再按变长 label 切片。"""
    compressed = gzip.compress(data, mtime=0)
    text = base64.b32encode(compressed).decode("ascii").rstrip("=").lower()
    out: list[str] = []
    i = 0
    while i < len(text):
        n = rng.randint(LABEL_MIN, LABEL_MAX)
        chunk = text[i:i + n]
        # 最后一个 label 若为奇数长度，往前借一位，保证总长仍是偶数
        if len(chunk) % 2 and i + n < len(text):
            chunk = text[i:i + n + 1]
            n += 1
        out.append(chunk)
        i += n
    return out


def random_labels(n: int, rng: random.Random) -> list[str]:
    return [
        "".join(rng.choice(B32_ALPHABET) for _ in range(rng.randint(LABEL_MIN, LABEL_MAX)))
        for _ in range(n)
    ]


class Timeline:
    def __init__(self) -> None:
        self.packets: list = []
        self.t = T0

    def add(self, pkt, dt: float = 0.0) -> None:
        self.t += dt
        pkt.time = self.t
        self.packets.append(pkt)


def dns_query(tl: Timeline, name: str, do: bool, rng: random.Random, dt: float) -> int:
    qid = rng.randint(1, 65535)
    sport = rng.randint(1024, 65535)

    q = (
        Ether(src=CLIENT_MAC, dst=GW_MAC)
        / IP(src=CLIENT_IP, dst=RESOLVER_IP)
        / UDP(sport=sport, dport=53)
        / DNS(id=qid, rd=1, qd=DNSQR(qname=name, qtype="A"),
              ar=[DNSRROPT(z=0x8000)] if do else [DNSRROPT(z=0, rclass=1232)])
    )
    tl.add(q, dt)

    an = [DNSRR(rrname=name, type="A", ttl=300, rdata=SERVER_IP)]
    if do:
        an.append(DNSRRRSIG(
            rrname=name,
            typecovered=1,
            algorithm=8,
            labels=name.count(".") + 1,
            originalttl=300,
            expiration=1_700_600_000,
            inception=1_699_900_000,
            keytag=random.randrange(1, 65535),
            signersname=ZONE,
            signature=bytes(random.randrange(256) for _ in range(64)),
        ))

    r = (
        Ether(src=GW_MAC, dst=CLIENT_MAC)
        / IP(src=RESOLVER_IP, dst=CLIENT_IP)
        / UDP(sport=53, dport=sport)
        / DNS(id=qid, qr=1, aa=1, rd=1, ra=1, ad=1 if do else 0,
              qd=DNSQR(qname=name, qtype="A"), an=an,
              ar=[DNSRROPT(z=0x8000 if do else 0, rclass=1232)])
    )
    tl.add(r, 0.002)
    return qid


def build_dns(tl: Timeline, rng: random.Random) -> tuple[list[str], list[str]]:
    elf = ELF.read_bytes()
    real = base32_labels(elf, rng)
    decoy = random_labels(DECOYS, rng)

    # 真数据严格串行；脏数据插在中间，可并发（这里简单按时间错开）
    di = 0
    for label in real:
        for _ in range(rng.randint(0, 2)):
            if di < len(decoy):
                dns_query(tl, f"{decoy[di]}.{ZONE}", do=False, rng=rng, dt=0.004)
                di += 1
        dns_query(tl, f"{label}.{ZONE}", do=True, rng=rng, dt=0.020)

    # 剩余脏数据
    while di < len(decoy):
        dns_query(tl, f"{decoy[di]}.{ZONE}", do=False, rng=rng, dt=0.004)
        di += 1

    # hint：八进制 ASCII，独立 zone
    for ch in HINT:
        dns_query(tl, f"{ord(ch):03o}.{HINT_ZONE}", do=False, rng=rng, dt=0.05)

    return real, decoy


def build_http(tl: Timeline, rng: random.Random) -> None:
    png = PNG.read_bytes()
    sport = rng.randint(20000, 60000)
    cseq = rng.randint(1, 100000)
    sseq = rng.randint(1, 100000)

    def c2s(flags: str, seq: int, ack: int, payload: bytes = b"", dt: float = 0.001):
        tl.add(
            Ether(src=CLIENT_MAC, dst=GW_MAC)
            / IP(src=CLIENT_IP, dst=SERVER_IP)
            / TCP(sport=sport, dport=80, flags=flags, seq=seq, ack=ack)
            / payload,
            dt,
        )

    def s2c(flags: str, seq: int, ack: int, payload: bytes = b"", dt: float = 0.001):
        tl.add(
            Ether(src=GW_MAC, dst=CLIENT_MAC)
            / IP(src=SERVER_IP, dst=CLIENT_IP)
            / TCP(sport=80, dport=sport, flags=flags, seq=seq, ack=ack)
            / payload,
            dt,
        )

    # 握手
    c2s("S", cseq, 0, dt=0.010)
    s2c("SA", sseq, cseq + 1, dt=0.002)
    cseq += 1
    sseq += 1
    c2s("A", cseq, sseq, dt=0.001)

    # 请求
    req = (
        b"GET /assets/dnsmaster.png HTTP/1.1\r\n"
        b"Host: file.ctf\r\n"
        b"User-Agent: Mozilla/5.0 (Windows NT 10.0; Win64; x64)\r\n"
        b"Accept: image/avif,image/webp,image/png,image/*,*/*;q=0.8\r\n"
        b"Connection: keep-alive\r\n\r\n"
    )
    c2s("PA", cseq, sseq, req, dt=0.002)
    cseq += len(req)
    s2c("A", sseq, cseq, dt=0.002)

    # 响应头 + 正文
    header = (
        b"HTTP/1.1 200 OK\r\n"
        b"Server: nginx/1.24.0\r\n"
        b"Date: Tue, 28 Oct 2026 12:00:00 GMT\r\n"
        b"Content-Type: image/png\r\n"
        b"Content-Length: " + str(len(png)).encode() + b"\r\n"
        b"Connection: keep-alive\r\n\r\n"
    )
    body = header + png
    s2c("PA", sseq, cseq, body[:1400], dt=0.003)
    sseq += 1400
    body = body[1400:]

    i = 0
    while body:
        chunk, body = body[:1400], body[1400:]
        s2c("PA", sseq, cseq, chunk, dt=0.0008)
        sseq += len(chunk)
        i += 1
        if i % 12 == 0:                      # 客户端周期性回 ACK
            c2s("A", cseq, sseq, dt=0.0005)

    c2s("A", cseq, sseq, dt=0.002)
    # 结束
    c2s("FA", cseq, sseq, dt=0.002)
    s2c("FA", sseq, cseq + 1, dt=0.002)
    c2s("A", cseq + 1, sseq + 1, dt=0.001)


def main() -> None:
    ap = argparse.ArgumentParser(description="构建 DNSMaster 的 pcap")
    ap.add_argument("--verify", action="store_true")
    ap.add_argument("--out", type=Path, default=OUT)
    args = ap.parse_args()

    if args.verify:
        verify(args.out)
        return

    rng = random.Random(SEED)
    tl = Timeline()
    real, decoy = build_dns(tl, rng)
    build_http(tl, rng)

    wrpcap(str(args.out), tl.packets)
    size = args.out.stat().st_size
    print(f"[✓] {args.out}  {size:,} B")
    print(f"    真查询 {len(real)} 条（{len(ELF.read_bytes()):,} 字节 ELF → gzip → Base32 切片）")
    print(f"    脏数据 {len(decoy)} 条")
    print(f"    hint   {len(HINT)} 条（{HINT_ZONE}）")
    print(f"    HTTP   {len(PNG.read_bytes()):,} B 图片")
    print(f"    总计   {len(tl.packets):,} 个包")


def verify(path: Path) -> None:
    """回读 pcap，按 DO=1 过滤重建 Base32/gzip，并和 ELF 比对。"""
    from scapy.all import rdpcap

    pkts = rdpcap(str(path))
    labels: list[str] = []

    for p in pkts:
        if DNS not in p or p[DNS].qr != 0:
            continue
        qname = p[DNS].qd.qname.decode()
        if not qname.endswith(f".{ZONE}."):
            continue
        opt = p[DNS].ar
        do = bool(opt and opt.type == 41 and opt.z & 0x8000)
        if do:
            labels.append(qname.split(".")[0])

    text = "".join(labels)
    padded = text.upper() + "=" * ((8 - len(text) % 8) % 8)
    compressed = base64.b32decode(padded)
    data = gzip.decompress(compressed)
    want = ELF.read_bytes()

    print(f"真查询 {len(labels)} 条，拼出 {len(data):,} 字节")
    print(f"ELF    {len(want):,} 字节")
    print("SHA-256 pcap:", hashlib.sha256(data).hexdigest())
    print("SHA-256 ELF :", hashlib.sha256(want).hexdigest())
    print("一致:", data == want)


if __name__ == "__main__":
    main()
