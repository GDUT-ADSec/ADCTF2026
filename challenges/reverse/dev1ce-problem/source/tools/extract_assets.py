"""从 exe 的 PE 资源里导出全部素材（等价于 Resource Hacker 的导出操作）。"""

from __future__ import annotations

import sys
from pathlib import Path

import pefile

# 资源名 -> 落盘文件名（素材以 RT_RCDATA 内嵌，字节与出题时的 PNG/WAV 完全一致）
NAME_MAP = {
    "STAR_PNG": "star.png",
    "BACKGROUND_PNG": "background.png",
    "RUBY_BAYONET_PNG": "ruby_bayonet.png",
    "ETERNAL_AWP_PNG": "eternal_awp.png",
    "BOOT_WAV": "boot.wav",
    "PICKUP_WAV": "pickup.wav",
    "DEATH_WAV": "death.wav",
    "FONT_PNG": "font.png",
}


def iter_rcdata(pe: pefile.PE):
    if not hasattr(pe, "DIRECTORY_ENTRY_RESOURCE"):
        return
    image = pe.get_memory_mapped_image()
    for type_entry in pe.DIRECTORY_ENTRY_RESOURCE.entries:
        type_id = type_entry.id if type_entry.id is not None else None
        if type_id != pefile.RESOURCE_TYPE["RT_RCDATA"]:
            continue
        for name_entry in type_entry.directory.entries:
            name = name_entry.name.string.decode("utf-8", "replace") if name_entry.name else str(name_entry.id)
            for lang_entry in name_entry.directory.entries:
                data_struct = lang_entry.data.struct
                rva = data_struct.OffsetToData
                size = data_struct.Size
                yield name, image[rva : rva + size]


def extract(exe: Path, outdir: Path) -> dict[str, Path]:
    outdir.mkdir(parents=True, exist_ok=True)
    pe = pefile.PE(str(exe), fast_load=False)
    written: dict[str, Path] = {}
    for name, data in iter_rcdata(pe):
        filename = NAME_MAP.get(name, name.lower() + ".bin")
        path = outdir / filename
        path.write_bytes(bytes(data))
        written[name] = path
    return written


def main() -> int:
    exe = Path(sys.argv[1]) if len(sys.argv) > 1 else Path("attachments/dev1ceProblem.exe")
    outdir = Path(sys.argv[2]) if len(sys.argv) > 2 else Path("extracted")
    written = extract(exe, outdir)
    for name, path in sorted(written.items()):
        print(f"[extract] {name:18s} -> {path}  {path.stat().st_size} B")
    if not written:
        print("[extract] 未找到任何 RCDATA 资源")
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
