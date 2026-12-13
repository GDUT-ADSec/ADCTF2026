"""装配 attachments/：交付物 + 线索文件 + 素材来源说明 + SHA256SUMS。"""

from __future__ import annotations

import shutil
import sys

import common as C

SOURCES_MD = """# 素材来源与许可

## 1. 随 exe 内嵌的运行时素材（全部由脚本生成）

| 文件 | 生成方式 | 脚本 |
| --- | --- | --- |
| `star.png` | 黑色（#111111）5 角星多边形栅格化 + 二值 alpha，后续叠加 Alpha-LSB | `source/tools/gen_assets.py` |
| `background.png` | 程序化云朵，横向无缝平铺 | 同上 |
| `ruby_bayonet.png` | 45° 斜放的匕首：多边形刀身 + 护手 + 缠绕握柄 + 宝石尾坠（6× 超采样） | 同上 |
| `eternal_awp.png` | 狙击枪侧视：枪托 / 机匣 / 瞄准镜 / 弹匣 / 两脚架 / 消焰器（4× 超采样） | 同上 |
| `boot.wav` / `pickup.wav` / `death.wav` | numpy 合成（正弦 + 包络 + 确定性噪声） | 同上 |
| `font.png` | DejaVuSansMono 烘成的 ASCII 字形图集 | 同上 |

上述素材均为本项目原创生成，不含任何第三方版权字节。

## 2. 视觉风格参考（仅参考设计语言，未复制任何字节）

- Chrome Dino（`chrome://dino`）的横向无限跑酷布局：单色地面线、视差云层、
  右上角分数、极简配色（#535353 / #F7F7F7）、60 FPS 手感。
- 像素风图标常见的 32×32 网格与两色块面画法（Kenney 风格）。

这些参考只用于确定尺寸、配色与节奏，最终图形全部由 `gen_assets.py` 生成。

## 3. 第三方组件

| 组件 | 版本 | 许可 | 用途 |
| --- | --- | --- | --- |
| SDL2 | 2.30.9 | zlib License | 窗口 / 渲染 / 音频（静态链接，不随附件分发 DLL） |
| zlib | 系统 UCRT64 提供 | zlib License | PNG 解压 |
| DejaVuSansMono | 2.37 | Bitstream Vera + Public Domain | 字形图集来源，字体文件固化在 `source/assets/fonts/` |

SDL2 与 DejaVu 的许可证与本项目 GPL-3.0-only 兼容。
"""


def main() -> int:
    C.ensure_dirs()

    incident = C.SOURCE / "assets" / "incident.log"
    if incident.exists():
        shutil.copyfile(incident, C.ATTACH / "incident.log")
        print(f"[asm] incident.log -> {C.ATTACH / 'incident.log'}")

    cc0 = C.SOURCE / "assets" / "cc0"
    if cc0.exists():
        for item in cc0.iterdir():
            if item.is_file():
                shutil.copyfile(item, C.ATTACH / "assets" / item.name)

    (C.ATTACH / "assets" / "SOURCES.md").write_text(SOURCES_MD, encoding="utf-8", newline="\n")

    targets = ["dev1ceProblem.exe", "core.dat", "incident.log"]
    lines = []
    for name in targets:
        path = C.ATTACH / name
        if not path.exists():
            raise SystemExit(f"缺少交付物：{path}")
        lines.append(f"{C.sha256_file(path)}  {name}")
        print(f"[asm] {name:22s} {path.stat().st_size:>9d} B  {C.sha256_file(path)[:16]}")

    (C.ATTACH / "SHA256SUMS").write_text("\n".join(lines) + "\n", encoding="utf-8", newline="\n")
    print(f"[asm] SHA256SUMS 已写入（{len(lines)} 项）")
    return 0


if __name__ == "__main__":
    sys.exit(main())
