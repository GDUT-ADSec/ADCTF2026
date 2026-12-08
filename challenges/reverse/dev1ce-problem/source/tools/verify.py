"""出题人验收：T1–T11 全链路自检。

    python source/tools/verify.py            # 全部
    python source/tools/verify.py -k ce      # 只跑名称含 ce 的项

任何一项失败都会以非零码退出。
"""

from __future__ import annotations

import argparse
import ctypes
import hashlib
import io
import math
import os
import subprocess
import sys
import time
import zipfile
from ctypes import wintypes as wt
from pathlib import Path

import pefile
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.exceptions import InvalidTag
from PIL import Image

import common as C
import extract_assets
import stego

AAD = b"DEVICE/RESTORE/v1"
TOOLS = C.BUILD / "tools.exe"

RESULTS: list[tuple[str, bool, str]] = []


def check(name: str, ok: bool, detail: str = "") -> None:
    RESULTS.append((name, bool(ok), detail))
    mark = "PASS" if ok else "FAIL"
    print(f"[{mark}] {name}" + (f"  —  {detail}" if detail else ""))


# --------------------------------------------------------------------------
# T1 正常游戏可通关（无头机器人）
# --------------------------------------------------------------------------


def t01_playthrough() -> None:
    if not TOOLS.exists():
        check("T1 正常游戏可通关", False, f"缺少 {TOOLS}")
        return
    out = subprocess.run([str(TOOLS), "bot", "900"], capture_output=True, text=True, timeout=600)
    ok = out.returncode == 0 and "state=recovery" in out.stdout
    check("T1 正常游戏可通关（机器人 0 死亡打到 3000）", ok, out.stdout.strip())


# --------------------------------------------------------------------------
# T2 Cheat Engine 路线：外部进程扫描 + 改写 g_score
# --------------------------------------------------------------------------

kernel32 = ctypes.WinDLL("kernel32", use_last_error=True)
user32 = ctypes.WinDLL("user32", use_last_error=True)

PROCESS_QUERY_INFORMATION = 0x0400
PROCESS_VM_READ = 0x0010
PROCESS_VM_WRITE = 0x0020
MEM_COMMIT = 0x1000
PAGE_READWRITE = 0x04
PAGE_EXECUTE_READWRITE = 0x40
MAX_REGION = 64 * 1024 * 1024


class MBI(ctypes.Structure):
    _fields_ = [
        ("BaseAddress", ctypes.c_void_p),
        ("AllocationBase", ctypes.c_void_p),
        ("AllocationProtect", wt.DWORD),
        ("PartitionId", wt.WORD),
        ("RegionSize", ctypes.c_size_t),
        ("State", wt.DWORD),
        ("Protect", wt.DWORD),
        ("Type", wt.DWORD),
    ]


def _read(h, addr: int, size: int) -> bytes:
    buf = ctypes.create_string_buffer(size)
    got = ctypes.c_size_t(0)
    if not kernel32.ReadProcessMemory(h, ctypes.c_void_p(addr), buf, size, ctypes.byref(got)):
        return b""
    return buf.raw[: got.value]


def _write_u32(h, addr: int, value: int) -> bool:
    buf = ctypes.c_uint32(value)
    got = ctypes.c_size_t(0)
    return bool(kernel32.WriteProcessMemory(h, ctypes.c_void_p(addr), ctypes.byref(buf), 4,
                                            ctypes.byref(got)))


def _read_u32(h, addr: int) -> int | None:
    raw = _read(h, addr, 4)
    return int.from_bytes(raw, "little") if len(raw) == 4 else None


def _regions(h):
    addr = 0
    mbi = MBI()
    limit = 0x7FFFFFFEFFFF
    while addr < limit:
        if not kernel32.VirtualQueryEx(h, ctypes.c_void_p(addr), ctypes.byref(mbi), ctypes.sizeof(mbi)):
            break
        base = mbi.BaseAddress or 0
        size = int(mbi.RegionSize)
        if base == 0 and size == 0:
            break
        yield base, size, mbi.State, mbi.Protect
        addr = base + size


_psapi = ctypes.WinDLL("psapi", use_last_error=True)


def _module_base(h) -> int:
    mods = (wt.HMODULE * 1024)()
    need = wt.DWORD()
    _psapi.EnumProcessModulesEx(h, ctypes.byref(mods), ctypes.sizeof(mods), ctypes.byref(need), 3)
    return int(mods[0]) if need.value else 0


def _module_data_ranges(h, exe: Path) -> list[tuple[int, int]]:
    """游戏模块的可写数据段（.data/.bss）——CE 里"只扫游戏模块"最实用。"""
    base = _module_base(h)
    if not base:
        return []
    pe = pefile.PE(str(exe), fast_load=True)
    ranges = []
    for section in pe.sections:
        chars = section.Characteristics
        if chars & 0x80000000 and chars & 0x40000000:  # MEM_WRITE | MEM_READ
            ranges.append((base + section.VirtualAddress, int(section.Misc_VirtualSize)))
    return ranges


def _scan_value_range(h, lo: int, hi: int, ranges: list[tuple[int, int]] | None = None) -> dict[int, int]:
    found: dict[int, int] = {}
    if ranges is None:
        ranges = [
            (base, size)
            for base, size, state, protect in _regions(h)
            if state == MEM_COMMIT and protect in (PAGE_READWRITE, PAGE_EXECUTE_READWRITE) and 0 < size <= MAX_REGION
        ]
    for base, size in ranges:
        data = _read(h, base, size)
        if not data:
            continue
        for off in range(0, len(data) - 3, 4):
            v = int.from_bytes(data[off : off + 4], "little")
            if lo <= v <= hi:
                found[base + off] = v
    return found


def _window_for_pid(pid: int) -> int | None:
    hits: list[int] = []
    proto = ctypes.WINFUNCTYPE(wt.BOOL, wt.HWND, wt.LPARAM)

    def cb(hwnd, _):
        owner = wt.DWORD()
        user32.GetWindowThreadProcessId(hwnd, ctypes.byref(owner))
        if owner.value == pid and user32.IsWindowVisible(hwnd):
            hits.append(hwnd)
        return True

    user32.EnumWindows(proto(cb), 0)
    return hits[0] if hits else None


def t02_cheat_engine() -> None:
    """模拟 Cheat Engine 的完整流程：附加 → 已知值扫描 → 增长筛选 → 改写 → 观察状态切换。"""
    exe = C.ATTACH / "dev1ceProblem.exe"
    proc = subprocess.Popen([str(exe)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
                            stdin=subprocess.DEVNULL)
    h = None
    try:
        time.sleep(1.8)
        hwnd = _window_for_pid(proc.pid)
        if not hwnd:
            check("T2 Cheat Engine 改分通关", False, "找不到游戏窗口")
            return

        user32.ShowWindow(hwnd, 9)  # SW_RESTORE
        user32.SetForegroundWindow(hwnd)
        user32.SetFocus(hwnd)
        time.sleep(0.2)
        user32.PostMessageW(hwnd, 0x0100, 0x20, 0x00390001)  # WM_KEYDOWN VK_SPACE
        user32.PostMessageW(hwnd, 0x0101, 0x20, 0xC0390001)
        time.sleep(1.0)

        h = kernel32.OpenProcess(PROCESS_QUERY_INFORMATION | PROCESS_VM_READ | PROCESS_VM_WRITE,
                                 False, proc.pid)
        if not h:
            check("T2 Cheat Engine 改分通关", False, "OpenProcess 失败")
            return

        # 三次采样：只扫游戏模块的数据段，间隔 1.5 秒，分数应稳定 +15
        ranges = _module_data_ranges(h, exe)
        if ranges:
            print(f"    模块数据段：{[hex(b) for b, _ in ranges]}")
        snaps, stamps = [], []
        for _ in range(3):
            stamps.append(time.perf_counter())
            snaps.append(_scan_value_range(h, 5, 900, ranges or None))
            time.sleep(1.5)

        candidates = []
        for addr, v0 in snaps[0].items():
            if addr not in snaps[1] or addr not in snaps[2]:
                continue
            e1 = 10.0 * (stamps[1] - stamps[0])
            e2 = 10.0 * (stamps[2] - stamps[1])
            d1 = snaps[1][addr] - v0
            d2 = snaps[2][addr] - snaps[1][addr]
            if abs(d1 - e1) <= 6 and abs(d2 - e2) <= 6:
                candidates.append((addr, v0, snaps[1][addr], snaps[2][addr]))

        if not candidates:
            check("T2 Cheat Engine 改分通关", False, f"未定位分数变量（首轮候选 {len(snaps[0])}）")
            return

        addr, v0, v1, v2 = min(candidates, key=lambda c: abs((c[3] - c[2]) - 15) + abs((c[2] - c[1]) - 15))

        # 机器人不在操作，此时多半已经撞死；先重开一局再改写，才能观察"进入恢复终端"的瞬间
        user32.PostMessageW(hwnd, 0x0100, 0x52, 0x00130001)  # 'R' 重开
        user32.PostMessageW(hwnd, 0x0101, 0x52, 0xC0130001)
        time.sleep(0.15)
        user32.PostMessageW(hwnd, 0x0100, 0x20, 0x00390001)  # 空格开始
        user32.PostMessageW(hwnd, 0x0101, 0x20, 0xC0390001)
        time.sleep(0.2)
        _write_u32(h, addr, 3000)
        time.sleep(0.8)
        after1 = _read_u32(h, addr)
        card = _grab_window(hwnd, C.ROOT / "writeup" / "images" / "01-recovery-real.png")
        time.sleep(1.0)
        after2 = _read_u32(h, addr)

        frozen = after1 == after2 and after1 is not None and after1 >= 3000
        detail = (f"三次采样 {v0}→{v1}→{v2}，写入 3000 后读回 {after1}/{after2}"
                  f"（{'已冻结在 >=3000' if frozen else '仍在变化'}），"
                  f"画面中心卡片像素={card}")
        check("T2 Cheat Engine 改分通关（外部扫描+改写+恢复界面）", frozen and card == (255, 255, 255),
              detail)
    finally:
        if h:
            kernel32.CloseHandle(h)
        if proc.poll() is None:
            proc.kill()
        proc.wait(timeout=10)


def _grab_window(hwnd: int, out: Path) -> tuple[int, int, int]:
    gdi32 = ctypes.WinDLL("gdi32", use_last_error=True)
    rect = wt.RECT()
    user32.GetClientRect(hwnd, ctypes.byref(rect))
    w, hh = rect.right - rect.left, rect.bottom - rect.top
    if w <= 0 or hh <= 0:
        raise RuntimeError("窗口尺寸异常")
    src = user32.GetDC(hwnd)
    mem = gdi32.CreateCompatibleDC(src)
    bmp = gdi32.CreateCompatibleBitmap(src, w, hh)
    gdi32.SelectObject(mem, bmp)
    user32.PrintWindow(hwnd, mem, 1)

    class BITMAPINFOHEADER(ctypes.Structure):
        _fields_ = [("biSize", wt.DWORD), ("biWidth", wt.LONG), ("biHeight", wt.LONG),
                    ("biPlanes", wt.WORD), ("biBitCount", wt.WORD), ("biCompression", wt.DWORD),
                    ("biSizeImage", wt.DWORD), ("biXPelsPerMeter", wt.LONG),
                    ("biYPelsPerMeter", wt.LONG), ("biClrUsed", wt.DWORD), ("biClrImportant", wt.DWORD)]

    bi = BITMAPINFOHEADER()
    bi.biSize = ctypes.sizeof(bi)
    bi.biWidth, bi.biHeight = w, -hh
    bi.biPlanes, bi.biBitCount = 1, 32
    raw = ctypes.create_string_buffer(w * hh * 4)
    gdi32.GetDIBits(mem, bmp, 0, hh, raw, ctypes.byref(bi), 0)

    # DIB 是 BGRA，按 raw 模式读入避免红蓝互换
    img = Image.frombuffer("RGBA", (w, hh), raw.raw, "raw", "BGRA", 0, 1).convert("RGB")
    out.parent.mkdir(parents=True, exist_ok=True)
    img.save(out)

    probe = img.getpixel((250, 205)) if w > 260 and hh > 210 else (0, 0, 0)

    gdi32.DeleteObject(bmp)
    gdi32.DeleteDC(mem)
    user32.ReleaseDC(hwnd, src)
    return probe



# --------------------------------------------------------------------------
# T3 / T6 / T7 / T8 / T9 / T10 静态与密码学检查
# --------------------------------------------------------------------------


def t03_flag_independence() -> None:
    cfg = C.load_config()
    flag1 = cfg["flags"]["flag1"].encode()
    flag2 = cfg["flags"]["flag2"].encode()
    exe = (C.ATTACH / "dev1ceProblem.exe").read_bytes()
    core = (C.ATTACH / "core.dat").read_bytes()
    ok = flag1 not in exe and flag2 not in exe and flag1 not in core and flag1 != flag2
    check("T3 两个 Flag 完全独立且不在明文产物中", ok,
          f"flag1/exe={flag1 in exe} flag2/exe={flag2 in exe} flag1/core={flag1 in core}")


def t04_image_stable() -> None:
    cfg = C.load_config()
    assets = extract_assets.extract(C.ATTACH / "dev1ceProblem.exe", C.BUILD / "verify")
    path = assets["STAR_PNG"]
    a = stego.extract_alpha_lsb(Image.open(path).convert("RGBA"))
    b = stego.extract_alpha_lsb(Image.open(path).convert("RGBA").copy())
    ok = a == b and a.hex() == cfg["materials"]["img_hex"]
    check("T4 图片通道可稳定提取", ok, f"IMG={a.hex()} / 预期 {cfg['materials']['img_hex']}")


def t05_audio_stable() -> None:
    cfg = C.load_config()
    assets = extract_assets.extract(C.ATTACH / "dev1ceProblem.exe", C.BUILD / "verify")
    samples, sr = stego.read_wav(assets["BOOT_WAV"])
    got = stego.extract_tones(samples, sr)
    errs = []
    for i in range(16):
        center = stego.NOTE_START + i * stego.NOTE_STEP + stego.NOTE_STEP / 2
        seg = samples[int((center - 0.06) * sr) : int((center + 0.06) * sr)]
        f = stego.peak_frequency(seg, sr)
        errs.append(abs(f - stego.TONES[got[i]]))
    ok = got == cfg["materials"]["aud_hex"] and max(errs) < 5.0
    check("T5 音频通道可稳定提取", ok, f"AUD={got} 最大频率误差 {max(errs):.2f} Hz")


def t06_kdf() -> None:
    cfg = C.load_config()
    logic_py = C.logic_hex(cfg)
    key = C.derive_key(cfg, cfg["materials"]["img_hex"], cfg["materials"]["aud_hex"], logic_py)
    seal = hashlib.sha256(b"SEAL|" + key).digest()[:4]
    exe = (C.ATTACH / "dev1ceProblem.exe").read_bytes()
    has_template = b"DEVICE/RESTORE/v1|%s|%s|%s|1993-10" in exe
    has_seal = seal in exe
    check("T6 密钥派生与 exe 内逻辑一致（模板串 + 密封承诺）", has_template and has_seal,
          f"template={has_template} seal={seal.hex()}={has_seal} LOGIC={logic_py}")


def _crypt(cfg, key: bytes, nonce: bytes, ct: bytes) -> bytes:
    return AESGCM(key).decrypt(nonce, ct, AAD)


def t07_correct_key() -> None:
    cfg = C.load_config()
    logic = C.logic_hex(cfg)
    key = C.derive_key(cfg, cfg["materials"]["img_hex"], cfg["materials"]["aud_hex"], logic)
    blob = (C.ATTACH / "core.dat").read_bytes()
    plain = _crypt(cfg, key, blob[4:16], blob[16:])
    with zipfile.ZipFile(io.BytesIO(plain)) as zf:
        flag = zf.read("flag.txt").decode().strip()
        names = sorted(zf.namelist())
    ok = flag == cfg["flags"]["flag2"] and names == ["flag.txt", "incident_report.txt", "terminal_backup.dat"]
    check("T7 正确密钥可解 core.dat 并拿到 Flag 2", ok, f"{names} flag={flag}")


def t08_wrong_key() -> None:
    cfg = C.load_config()
    logic = C.logic_hex(cfg)
    bad = bytearray(bytes.fromhex(cfg["materials"]["img_hex"]))
    bad[0] ^= 0x01
    key = C.derive_key(cfg, bytes(bad).hex(), cfg["materials"]["aud_hex"], logic)
    blob = (C.ATTACH / "core.dat").read_bytes()
    try:
        _crypt(cfg, key, blob[4:16], blob[16:])
        check("T8 错误密钥触发 GCM 认证失败", False, "居然解密成功了")
    except InvalidTag:
        check("T8 错误密钥触发 GCM 认证失败", True, "InvalidTag")


def t09_attachment_consistency() -> None:
    exes = list(C.ATTACH.glob("*.exe"))
    sums = C.ATTACH / "SHA256SUMS"
    ok_files = sums.exists()
    detail = f"exe 数量={len(exes)}"
    if ok_files:
        bad = []
        for line in sums.read_text(encoding="utf-8").splitlines():
            if not line.strip():
                continue
            digest, name = line.split(maxsplit=1)
            name = name.strip().lstrip("*")
            path = C.ATTACH / name
            if not path.exists() or C.sha256_file(path) != digest:
                bad.append(name)
        ok_files = not bad
        detail += f" SHA256SUMS={'一致' if ok_files else '不一致:' + str(bad)}"
    check("T9 附件一致性与校验清单", ok_files and len(exes) == 1, detail)


def t10_no_shortcuts() -> None:
    cfg = C.load_config()
    exe = (C.ATTACH / "dev1ceProblem.exe").read_bytes()
    core = (C.ATTACH / "core.dat").read_bytes()
    needles = {
        "flag{": b"flag{",
        "flag2": cfg["flags"]["flag2"].encode(),
        "IMG 串": cfg["materials"]["img_hex"].encode(),
        "AUD 串": cfg["materials"]["aud_hex"].encode(),
        "LOGIC 串": C.logic_hex(cfg).encode(),
    }
    hits = [k for k, v in needles.items() if v in exe]
    core_hits = [k for k, v in needles.items() if v in core and k != "flag2"]
    ok = not hits and not core_hits
    check("T10 无字符串搜索捷径（exe 内无 flag/材料明文）", ok, f"exe 命中={hits} core 命中={core_hits}")


def t11_imports() -> None:
    pe = pefile.PE(str(C.ATTACH / "dev1ceProblem.exe"))
    dlls = sorted({entry.dll.decode().lower() for entry in pe.DIRECTORY_ENTRY_IMPORT})
    allowed_prefix = ("kernel32", "user32", "gdi32", "winmm", "ole32", "oleaut32", "setupapi",
                      "imm32", "version", "shell32", "advapi32", "cfgmgr32", "hid", "rpcrt4",
                      "comdlg32", "shlwapi", "ws2_32", "dwmapi", "uxtheme", "powrprof", "bcrypt",
                      "secur32", "crypt32", "iphlpapi", "dnsapi", "msimg32", "wininet", "ntdll",
                      "api-ms-win-crt")
    unexpected = [d for d in dlls if not d.startswith(allowed_prefix)]
    check("T11 仅依赖系统 DLL（无 SDL2.dll 等外部依赖）", not unexpected, f"imports={dlls}")


TESTS = [
    ("T1", t01_playthrough),
    ("T2", t02_cheat_engine),
    ("T3", t03_flag_independence),
    ("T4", t04_image_stable),
    ("T5", t05_audio_stable),
    ("T6", t06_kdf),
    ("T7", t07_correct_key),
    ("T8", t08_wrong_key),
    ("T9", t09_attachment_consistency),
    ("T10", t10_no_shortcuts),
    ("T11", t11_imports),
]


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("-k", "--filter", default="", help="只跑名称含该子串的项")
    args = ap.parse_args()

    for name, fn in TESTS:
        if args.filter and args.filter not in name and args.filter.lower() not in fn.__name__:
            continue
        try:
            fn()
        except Exception as exc:  # noqa: BLE001
            check(f"{name} {fn.__name__}", False, f"异常：{exc}")

    failed = [r for r in RESULTS if not r[1]]
    print(f"\n总计 {len(RESULTS)} 项，通过 {len(RESULTS) - len(failed)} 项，失败 {len(failed)} 项")
    for name, ok, detail in RESULTS:
        if not ok:
            print(f"  FAIL {name}: {detail}")
    return 0 if not failed else 1


if __name__ == "__main__":
    sys.exit(main())
