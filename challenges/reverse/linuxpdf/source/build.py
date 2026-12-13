#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""build.py — 按 linuxpdfre.md 的流程把题目打包进 out/linux.pdf

流程分六段，和题解里的顺序一一对应：

  1. 准备       依赖检查（gcc-riscv64 / qemu-static / pdfrw）
  2. 题目二进制 交叉编译 challenge.c -> challenge/chal64
  3. 上游构建   emsdk -> tinyemu(asm.js) -> Alpine riscv64 rootfs（等价 build.sh）
  4. chroot 配置 qemu-static / resolv.conf / repositories / apk add / inittab / .profile
  5. 放入题目   /root/chal
  6. 重新打包   build/files -> embed -> gen_pdf -> out/linux.pdf

用法（零参数）：

    python3 build.py

国内网络只改环境变量，不改代码：

    LINUXPDF_GH=https://ghproxy.net/https://github.com/ \\
    LINUXPDF_ALPINE=https://mirrors.aliyun.com/alpine/latest-stable/releases/riscv64 \\
    LINUXPDF_APK_MIRROR=https://mirrors.aliyun.com/alpine \\
    python3 build.py

改题后想快速重建（保留 emsdk/ 和 build/）：

    LINUXPDF_KEEP=1 python3 build.py
"""

import hashlib
import os
import re
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
BUILD = ROOT / "build"
OUT = ROOT / "out"
ALPINE = BUILD / "alpine"          # chroot 用的 rootfs
CHALLENGE = ROOT / "challenge"

BITS = 64
EMSDK_VER = "1.39.20"
EMSDK_TOOL = EMSDK_VER + "-fastcomp"

# 默认官方源；用环境变量覆盖成镜像，代码只有这一份
GH = os.environ.get("LINUXPDF_GH", "https://github.com/").rstrip("/") + "/"
ALPINE_REL = os.environ.get(
    "LINUXPDF_ALPINE",
    "https://dl-cdn.alpinelinux.org/alpine/latest-stable/releases/riscv64").rstrip("/")
APK_MIRROR = os.environ.get(
    "LINUXPDF_APK_MIRROR",
    "https://dl-cdn.alpinelinux.org/alpine").rstrip("/")
KEEP = bool(os.environ.get("LINUXPDF_KEEP", "").strip())

CHAL_BIN = CHALLENGE / "chal64"
CMDLINE = ("quiet loglevel=0 swiotlb=1 console=tty0 root=root "
           "rootfstype=9p rootflags=trans=virtio rw")

GREEN, YELLOW, RED, RESET = "\033[1;32m", "\033[1;33m", "\033[1;31m", "\033[0m"


def step(title):
    print(f"\n{GREEN}==> {title}{RESET}")


def warn(msg):
    print(f"{YELLOW}[!] {msg}{RESET}")


def die(msg):
    print(f"{RED}[x] {msg}{RESET}")
    sys.exit(1)


def sh(cmd, check=True):
    print(f"    $ {cmd}")
    rc = subprocess.run(["bash", "-c", cmd], cwd=str(ROOT)).returncode
    if check and rc != 0:
        die(f"命令失败（exit {rc}）: {cmd}")
    return rc


def sha256(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def download(url, dest, expect_sha256=None):
    dest = Path(dest)
    if dest.exists() and dest.stat().st_size > 0:
        if expect_sha256 is None or sha256(dest) == expect_sha256:
            print(f"    已存在，跳过: {dest.name}")
            return
        dest.unlink()
    print(f"    下载 {url}")
    tmp = dest.with_name(dest.name + ".part")
    # 先按环境变量走（可能需要代理），失败再 --noproxy 直连
    base = ["-fL", "--retry", "3", "--retry-delay", "2",
            "--connect-timeout", "30", "--max-time", "1800",
            "-o", str(tmp), url]
    for label, extra in (("走环境代理", []), ("直连", ["--noproxy", "*"])):
        for _ in range(2):
            rc = subprocess.run(["curl"] + extra + base).returncode
            if rc == 0 and tmp.exists() and tmp.stat().st_size > 0:
                if expect_sha256 and sha256(tmp) != expect_sha256:
                    tmp.unlink(missing_ok=True)
                    continue
                tmp.replace(dest)
                print(f"    {dest.name}（{dest.stat().st_size} 字节，{label}）")
                return
        print(f"    {label}失败，换下一种方式")
    tmp.unlink(missing_ok=True)
    die(f"下载失败: {url}")


def write_sudo(dest, content, mode=0o644):
    """往 rootfs 里写文件：落临时文件再 sudo cp，避开 shell 引号问题。"""
    tmp = ROOT / ".rootfile.tmp"
    tmp.write_text(content, encoding="utf-8")
    sh(f"sudo cp -f '{tmp}' '{dest}'")
    sh(f"sudo chmod {mode:o} '{dest}'")
    tmp.unlink(missing_ok=True)


def chroot_run(script, check=True):
    """在 riscv64 rootfs 里执行脚本。

    chroot 内没有 riscv binfmt，qemu-static 只当最外层的解释器；
    脚本里每条 riscv 程序仍要显式过 qemu（见 ensure_agetty）。
    """
    tmp = ROOT / ".chroot.sh"
    tmp.write_text(script, encoding="utf-8")
    sh(f"sudo cp -f '{tmp}' '{ALPINE}/.chroot.sh'")
    tmp.unlink(missing_ok=True)
    try:
        return sh(f"sudo chroot '{ALPINE}' /usr/bin/qemu-riscv64-static "
                  f"/bin/sh /.chroot.sh", check=check)
    finally:
        sh(f"sudo rm -f '{ALPINE}/.chroot.sh'", check=False)


# ---------------------------------------------------------------- 1. 准备

def phase_prepare():
    step("1. 准备：依赖检查")
    for cmd in ("riscv64-linux-gnu-gcc", "gcc", "git", "curl", "tar", "python3", "sudo"):
        if not shutil.which(cmd):
            die(f"缺少命令: {cmd}")
    if not Path("/usr/bin/qemu-riscv64-static").exists():
        die("缺少 /usr/bin/qemu-riscv64-static，先 apt install qemu-user-static")
    if subprocess.run([sys.executable, "-c", "import pdfrw"],
                      capture_output=True).returncode:
        die("python3 缺 pdfrw，先 pip3 install pdfrw")
    for f in ("embed_files.py", "file_template.js", "gen_pdf.py", "pdflinux.js",
              f"vm_{BITS}.cfg", "tinyemu/Makefile.pdfjs", "web"):
        if not (ROOT / f).exists():
            die(f"当前目录不像 linuxpdf 仓库，缺 {f}")
    if not find_src():
        die("找不到 challenge.c")
    print("    依赖齐全")


def find_src():
    for p in (CHALLENGE / "challenge.c", ROOT / "challenge.c",
              ROOT / "source" / "challenge.c"):
        if p.exists():
            return p
    return None


# ---------------------------------------------------------------- 2. 题目二进制

def phase_compile():
    step("2. 交叉编译 challenge.c")
    CHALLENGE.mkdir(exist_ok=True)
    src = find_src()
    if src != CHALLENGE / "challenge.c":
        shutil.copy2(src, CHALLENGE / "challenge.c")
    sh(f"riscv64-linux-gnu-gcc -static -O2 -Wall -Wextra -s "
       f"-o '{CHAL_BIN}' '{CHALLENGE / 'challenge.c'}'")
    if CHAL_BIN.read_bytes()[:4] != b"\x7fELF":
        die("交叉编译产物不是 ELF")
    print(f"    {CHAL_BIN.name} {CHAL_BIN.stat().st_size} 字节")


# ---------------------------------------------------------------- 3. 上游构建

def phase_emsdk():
    emsdk = ROOT / "emsdk"
    if not emsdk.exists():
        sh(f"git clone --depth 1 {GH}emscripten-core/emsdk.git "
           f"--branch {EMSDK_VER} emsdk")
    if not (emsdk / ".emscripten").exists():
        print(f"    安装 {EMSDK_TOOL}（约 300MB）")
        sh(f"cd emsdk && ./emsdk install {EMSDK_TOOL}")
        sh(f"cd emsdk && ./emsdk activate {EMSDK_TOOL}")
    else:
        print("    已激活，跳过")


def phase_vm_image():
    download("https://bellard.org/tinyemu/diskimage-linux-riscv-2018-09-23.tar.gz",
             BUILD / "vm.tar.gz")
    if not (BUILD / "vm").exists():
        sh(f"tar -xf '{BUILD}/vm.tar.gz' -C '{BUILD}'")
        sh(f"mv {BUILD}/diskimage* '{BUILD}/vm'")
    for f in ("bbl64.bin", "kernel-riscv64.bin"):
        if not (BUILD / "vm" / f).exists():
            die(f"镜像里缺 {f}")


def phase_tinyemu():
    target = ROOT / "tinyemu" / "js" / f"riscvemu{BITS}.js"
    if target.exists():
        print("    已编译，跳过")
        return
    sh(f". ./emsdk/emsdk_env.sh >/dev/null 2>&1 && "
       f"emmake make -C tinyemu/ -f Makefile.pdfjs -j{os.cpu_count() or 2}")
    if not target.exists():
        die("tinyemu 编译完但没产出 riscvemu64.js")


def phase_tools():
    download("https://cdn.jsdelivr.net/npm/pako@2.1.0/dist/pako.min.js",
             BUILD / "pako.min.js")
    if not (BUILD / "build_files").exists():
        sh("gcc tinyemu/build_filelist.c tinyemu/fs_utils.c tinyemu/cutils.c "
           f"-o '{BUILD}/build_files'")


def phase_rootfs():
    if ALPINE.exists():
        print("    build/alpine 已存在，跳过")
        return
    yaml_path = BUILD / "alpine-releases.yaml"
    download(f"{ALPINE_REL}/latest-releases.yaml", yaml_path)
    text = yaml_path.read_text(encoding="utf-8")
    m = re.search(r"file:\s*(alpine-minirootfs-[0-9.]+-riscv64\.tar\.gz)", text)
    s = re.search(r"sha256:\s*([0-9a-f]{64})", text)
    if not m:
        die("解析 latest-releases.yaml 失败")
    fn = m.group(1)
    print(f"    rootfs: {fn}")
    download(f"{ALPINE_REL}/{fn}", BUILD / fn, s.group(1) if s else None)
    ALPINE.mkdir(parents=True, exist_ok=True)
    sh(f"tar -xf '{BUILD}/{fn}' -C '{ALPINE}'")


def phase_upstream():
    step("3. 上游构建：emsdk / tinyemu / pako / build_files / Alpine rootfs")
    BUILD.mkdir(exist_ok=True)
    OUT.mkdir(exist_ok=True)
    phase_emsdk()
    phase_vm_image()
    phase_tinyemu()
    phase_tools()
    phase_rootfs()
    print("    上游产物就绪")


# ---------------------------------------------------------------- 4. chroot 配置

def phase_chroot():
    step("4. chroot 配置 rootfs")

    # qemu-static + DNS
    sh(f"sudo cp -f /usr/bin/qemu-riscv64-static '{ALPINE}/usr/bin/'")
    sh(f"sudo cp -L /etc/resolv.conf '{ALPINE}/etc/resolv.conf'")

    # 软件源：按 rootfs 版本选分支，避免 latest-stable 漂移
    branch = "latest-stable"
    rel = ALPINE / "etc" / "alpine-release"
    if rel.exists():
        branch = "v" + ".".join(rel.read_text().strip().split(".")[:2])
    write_sudo(ALPINE / "etc" / "apk" / "repositories",
               f"{APK_MIRROR}/{branch}/main\n{APK_MIRROR}/{branch}/community\n")

    # 装包：agetty 是 respawn 的关键；busybox trigger 的报错可忽略
    for attempt in range(1, 4):
        print(f"    第 {attempt} 次 apk add")
        chroot_run("""
apk() { /usr/bin/qemu-riscv64-static /sbin/apk "$@"; }
apk update || true
apk add --no-cache agetty nano htop || true
""", check=False)
        if (ALPINE / "sbin" / "agetty").exists():
            break
        warn("agetty 未装上，重试")

    # 自动登录 / 启动画面
    if (ALPINE / "sbin" / "agetty").exists():
        inittab = "tty1::respawn:/sbin/agetty --autologin root tty0 linux\n"
    else:
        inittab = "tty1::respawn:/bin/sh -l\n"
    write_sudo(ALPINE / "etc" / "inittab", inittab)

    write_sudo(ALPINE / "root" / ".profile", """#!/bin/sh
mount -t proc none /proc
mount -t sysfs none /sys
hostname -F /etc/hostname
printf '\\033[2J\\033[H'
printf '\\n\\n      where is flag?\\n\\n'
while :; do sleep 3600; done
""", 0o755)

    write_sudo(ALPINE / "etc" / "hostname", "linuxpdf\n")
    for f in ("issue", "issue.net", "motd"):
        write_sudo(ALPINE / "etc" / f, "")
    print("    inittab / .profile / hostname / motd 就绪")


# ---------------------------------------------------------------- 5. 放入题目

def phase_install_chal():
    step("5. 放入 /root/chal")
    sh(f"sudo cp -f '{CHAL_BIN}' '{ALPINE}/root/chal'")
    sh(f"sudo chmod 755 '{ALPINE}/root/chal'")
    got = sha256(ALPINE / "root" / "chal")
    want = sha256(CHAL_BIN)
    if got != want:
        die("rootfs 里的 chal 与 challenge/chal64 不一致")
    print(f"    sha256 {got[:16]}…")


# ---------------------------------------------------------------- 6. 重新打包

def patch_vm_cfg():
    p = ROOT / f"vm_{BITS}.cfg"
    text = p.read_text(encoding="utf-8")
    new = re.sub(r'cmdline:\s*"[^"]*"', f'cmdline: "{CMDLINE}"', text, count=1)
    if new != text:
        p.write_text(new, encoding="utf-8")
        print("    vm_64.cfg：内核日志已静默")


def phase_pack():
    step("6. 重新打包 9pfs 并生成 PDF")
    patch_vm_cfg()

    # 每次重建，否则改了 chal 也打不进 PDF
    sh(f"sudo rm -rf '{BUILD}/files'")
    sh(f"mkdir -p '{BUILD}/files/root'")
    sh(f"sudo '{BUILD}/build_files' '{ALPINE}' '{BUILD}/files/root'")
    sh(f"cp vm_{BITS}.cfg 'build/vm/bbl{BITS}.bin' "
       f"'build/vm/kernel-riscv{BITS}.bin' 'build/files'")

    sh("python3 embed_files.py file_template.js build/files/ build/files.js")
    sh(f"cat build/pako.min.js build/files.js pdflinux.js "
       f"tinyemu/js/riscvemu{BITS}.js > out/compiled.js")
    sh("python3 gen_pdf.py out/compiled.js out/linux.pdf")
    sh("cp web/* out")

    pdf = OUT / "linux.pdf"
    if not pdf.exists():
        die("没生成 out/linux.pdf")
    print(f"\n{GREEN}[✓] {pdf}（{pdf.stat().st_size / 1048576:.1f} MB）{RESET}")


# ---------------------------------------------------------------- 清理

def cleanup():
    step("清理中间产物")
    for p in (BUILD, ROOT / "emsdk"):
        if p.exists():
            sh(f"sudo rm -rf '{p}'")
    for f in (ROOT / "tinyemu" / "js").glob("riscvemu*"):
        f.unlink()
    for f in OUT.iterdir():
        if f.name != "linux.pdf":
            shutil.rmtree(f) if f.is_dir() else f.unlink()
    for f in CHALLENGE.iterdir():
        if f.name not in ("challenge.c", "chal64"):
            shutil.rmtree(f) if f.is_dir() else f.unlink()
    for f in (ROOT / ".chroot.sh", ROOT / ".rootfile.tmp"):
        f.unlink(missing_ok=True)
    print("    只留 out/linux.pdf 和 challenge/{challenge.c,chal64}")


def main():
    print(f"    仓库: {ROOT}")
    phase_prepare()
    phase_compile()
    phase_upstream()
    phase_chroot()
    phase_install_chal()
    phase_pack()
    if KEEP:
        print(f"\n{YELLOW}LINUXPDF_KEEP 已设置，保留 build/ 和 emsdk/{RESET}")
    else:
        cleanup()


if __name__ == "__main__":
    main()
