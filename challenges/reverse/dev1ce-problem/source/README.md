# dev1ceProblem

RKK 实验室的终端遭到勒索程序攻击，攻击者在受感染终端上留下一个小游戏：
**打到 3000 分，就给你恢复密钥。**

本仓库是这套双难度 CTF 逆向题的完整出题工程 —— 游戏源码、素材生成、隐写嵌入、密钥派生、
加密容器、出题人题解与验收脚本，全部可复现。

| 题号 | 难度 | 入口 | 目标 |
| --- | --- | --- | --- |
| `dev1ceProblem#1` | Easy | `attachments/dev1ceProblem.exe` | 通关（或改内存）拿到试炼口令 `flag{...}` |
| `dev1ceProblem#2` | Master | **同一份附件** | 图像 / 音频 / 程序逻辑 三通道还原 → SHA-256 → AES-256-GCM 解 `core.dat` |

## 交付物

```
attachments/
├── dev1ceProblem.exe    3,116,032 B，素材全部内嵌在 PE 资源里，零 DLL 依赖（Win10/11 x64）
├── core.dat             5.4 KB，AES-256-GCM 容器（CORE | nonce12 | ciphertext | tag16）
├── incident.log         事件日志（线索，暂外置）
├── SHA256SUMS           交付物校验值
└── assets/SOURCES.md    素材来源与第三方许可
```

## 运行

双击 `dev1ceProblem.exe` 即可，不需要任何外部文件。
`SPACE` / `↑` 跳跃，`↓` 下蹲，`R` 重开。

## 构建

依赖：Windows x64、MinGW-w64 g++（UCRT64）、Python 3.11+（Pillow / numpy / scipy /
cryptography / pycryptodome / pefile / matplotlib）、`windres`。

```powershell
powershell -ExecutionPolicy Bypass -File source\build.ps1
```

脚本会：拉取并校验 SDL2 → 生成素材与隐写 → 编译资源与 exe → 加密 `core.dat` → 装配
`attachments/` → 跑 11 项验收（`source/tools/verify.py`）。
加 `-SkipAssets` 可复用已有素材，加 `-SkipVerify` 跳过验收。

## 出题人工具

```powershell
# 一条命令跑完 #1/#2 的完整解题链
python source\tools\solve.py

# 机器人试玩，验证"正常游玩可通关"
source\build\tools.exe bot 900

# 无头渲染界面（ready / running / recovery / gameover）
$env:SDL_VIDEODRIVER='dummy'; source\build\tools.exe shot out.bmp running

# 全量验收
python source\tools\verify.py
```

## 目录

```
source/          构建脚本、C++17 + SDL2 游戏源码、Python 工具
  config/        challenge.json：flag / 材料 / 常量的唯一真源
writeup/         中文题解与配图
```

## 协议

本项目以 **GPL-3.0-only** 发布，全文见 [`LICENSE`](LICENSE)。
SDL2 为 zlib 许可，DejaVu 字体为 Bitstream Vera 许可，详见
[`attachments/assets/SOURCES.md`](attachments/assets/SOURCES.md)。
