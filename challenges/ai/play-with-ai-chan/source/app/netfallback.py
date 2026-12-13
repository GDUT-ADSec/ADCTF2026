"""DNS fallback for deployments whose own resolver is broken.

Several challenge platforms give the container a ``/etc/resolv.conf`` that
points at a cluster DNS which never answers, while outbound TCP still works.
``getaddrinfo`` then fails for every name and the model endpoint looks
unreachable even though it is not.

This module asks a public resolver over UDP directly, and pins the answer into
``socket.getaddrinfo`` for that one hostname - the URL keeps the hostname, so
TLS SNI and certificate checks are unaffected.

Nothing here runs unless the normal lookup fails; the resolver list comes from
``AIOS_DNS_FALLBACK`` (default ``8.8.8.8``, comma separated).
"""
from __future__ import annotations

import os
import socket
import struct
import threading
import time

DEFAULT_SERVERS = tuple(
    item.strip()
    for item in os.getenv("AIOS_DNS_FALLBACK", "8.8.8.8").split(",")
    if item.strip()
)

_LOCK = threading.Lock()
_ORIGINAL = socket.getaddrinfo
_PINNED: dict[str, tuple[str, float]] = {}
_TTL = 300.0


def _build_query(name: str, tid: int) -> bytes:
    query = struct.pack(">HHHHHH", tid, 0x0100, 1, 0, 0, 0)
    for label in name.split("."):
        query += bytes([len(label)]) + label.encode()
    return query + b"\x00" + struct.pack(">HH", 1, 1)


def _parse_answer(data: bytes, tid: int) -> str | None:
    if len(data) < 12 or struct.unpack(">H", data[:2])[0] != tid:
        return None
    qd, an = struct.unpack(">HH", data[4:8])
    offset = 12
    for _ in range(qd):
        while offset < len(data) and data[offset] != 0:
            offset += data[offset] + 1
        offset += 5
    for _ in range(an):
        if data[offset] & 0xC0 == 0xC0:
            offset += 2
        else:
            while data[offset] != 0:
                offset += data[offset] + 1
            offset += 1
        rtype, _, _, rdlen = struct.unpack(">HHIH", data[offset : offset + 10])
        offset += 10
        if rtype == 1 and rdlen == 4:
            return ".".join(str(b) for b in data[offset : offset + 4])
        offset += rdlen
    return None


def query(server: str, name: str, timeout: float = 2.5) -> str | None:
    """Ask ``server`` for an A record without touching /etc/resolv.conf."""
    import secrets

    tid = secrets.randbelow(65536)
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as sock:
            sock.settimeout(timeout)
            sock.sendto(_build_query(name, tid), (server, 53))
            data, _ = sock.recvfrom(1024)
    except OSError:
        return None
    try:
        return _parse_answer(data, tid)
    except Exception:  # noqa: BLE001 - malformed answer from a hostile network
        return None


def resolve(name: str, servers: tuple[str, ...] = DEFAULT_SERVERS) -> str | None:
    for server in servers:
        address = query(server, name)
        if address:
            return address
    return None


def pin(name: str, address: str) -> None:
    """Make ``getaddrinfo`` answer ``name`` with ``address`` (this host only)."""
    with _LOCK:
        _PINNED[name] = (address, time.time())
        if socket.getaddrinfo is not _patched:
            socket.getaddrinfo = _patched


def _patched(host, port, family=0, type=0, proto=0, flags=0):  # noqa: A002
    entry = _PINNED.get(host)
    if entry and time.time() - entry[1] < _TTL:
        address = entry[0]
        return [
            (
                socket.AF_INET,
                socket.SOCK_STREAM if type in (0, socket.SOCK_STREAM) else type,
                socket.IPPROTO_TCP if proto in (0, socket.IPPROTO_TCP) else proto,
                "",
                (address, port if isinstance(port, int) else int(port)),
            )
        ]
    return _ORIGINAL(host, port, family, type, proto, flags)


def ensure(host: str, log=None) -> str | None:
    """Return an address for ``host``, pinning it if the system lookup failed."""
    try:
        socket.getaddrinfo(host, 443, proto=socket.IPPROTO_TCP)
        return None
    except OSError:
        pass
    address = resolve(host)
    if address:
        pin(host, address)
        if log:
            log.warning("system DNS failed for %s; pinned %s from 8.8.8.8", host, address)
    return address
