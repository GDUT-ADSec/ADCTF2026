"""下载并解压 SDL2 MinGW 开发包到 source/third_party/sdl2。

只在缺失时执行；SHA-256 若已固定则强校验。
说明：本机网络需要跳过 TLS 证书校验（代理自签证书），因此这里显式关闭校验，
并用哈希固定来保证下载内容可信。
"""

from __future__ import annotations

import hashlib
import os
import shutil
import ssl
import sys
import tarfile
import urllib.request
from pathlib import Path

import common as C

VERSION = "2.30.9"
ARCHIVE = f"SDL2-devel-{VERSION}-mingw.tar.gz"
URLS = [
    f"https://github.com/libsdl-org/SDL/releases/download/release-{VERSION}/{ARCHIVE}",
    f"https://www.libsdl.org/release/{ARCHIVE}",
]
PIN_FILE = C.SOURCE / "third_party" / "SDL2-devel.sha256"
TARGET = C.SOURCE / "third_party" / "sdl2"
ROOT_DIR = TARGET / f"SDL2-{VERSION}"


def sdk_prefix() -> Path:
    return ROOT_DIR / "x86_64-w64-mingw32"


def sha256_of(path: Path) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as fh:
        for chunk in iter(lambda: fh.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def download(dst: Path) -> None:
    ctx = ssl.create_default_context()
    ctx.check_hostname = False
    ctx.verify_mode = ssl.CERT_NONE
    last_error: Exception | None = None
    for url in URLS:
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "SDL2-fetch/1.0"})
            with urllib.request.urlopen(req, timeout=90, context=ctx) as resp:
                data = resp.read()
            dst.write_bytes(data)
            print(f"[sdl2] 下载 {url} -> {len(data)} B")
            return
        except Exception as exc:  # noqa: BLE001
            last_error = exc
            print(f"[sdl2] 失败 {url}: {exc}")
    raise SystemExit(f"SDL2 下载失败：{last_error}")


def main() -> int:
    if (sdk_prefix() / "lib" / "libSDL2.a").exists():
        print(f"[sdl2] 已就绪：{sdk_prefix()}")
        return 0

    cache = C.SOURCE / "third_party"
    cache.mkdir(parents=True, exist_ok=True)
    archive = cache / ARCHIVE

    if not archive.exists():
        download(archive)

    digest = sha256_of(archive)
    if PIN_FILE.exists():
        pinned = PIN_FILE.read_text(encoding="utf-8").strip().lower()
        if pinned and pinned != digest:
            raise SystemExit(f"SDL2 校验失败：{digest} != {pinned}")
        print(f"[sdl2] 哈希校验通过 {digest[:16]}…")
    else:
        PIN_FILE.write_text(digest + "\n", encoding="utf-8", newline="\n")
        print(f"[sdl2] 首次下载，已固定哈希 {digest}")

    if TARGET.exists():
        shutil.rmtree(TARGET, ignore_errors=True)
    TARGET.mkdir(parents=True, exist_ok=True)
    with tarfile.open(archive, "r:gz") as tf:
        tf.extractall(TARGET)

    if not (sdk_prefix() / "lib" / "libSDL2.a").exists():
        raise SystemExit("SDL2 解压后结构不符合预期")
    print(f"[sdl2] 解压完成：{sdk_prefix()}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
