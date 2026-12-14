# Snake50000 构建指引

本题目附件 `snake50000.exe` 为**可重现构建**产物：从本目录源码 + 下述流程可完整重建出与附件
SHA256 一致性可验证的游戏（加密层密钥为固定值，构建过程确定性；IV 随机不影响游戏功能）。

## 1. Docker 镜像构建

不适用（Windows 本地单机游戏，无服务端）。

## 2. 导出模板构建（自编 Godot 引擎模板）

### 构建环境

- 操作系统内核及架构: `Microsoft Windows [版本 10.0.26200.9974]` (x86_64)
- 语言版本: `Python 3.14.0`（构建工具链用）
- 包管理器及构建工具版本:
  - `SCons 4.11.1`
  - `gcc.exe (x86_64-posix-seh-rev0, Built by MinGW-Builds project) 15.2.0`
  - `pip 26.0.1`
- 引擎源码: [Godot 4.5.1-stable](https://github.com/godotengine/godot/tree/4.5.1-stable)

### 构建指令

```bash
# 1) 获取引擎源码并应用魔改补丁（key 变换混淆层，见补丁内注释）
git clone --depth 1 --branch 4.5.1-stable https://github.com/godotengine/godot.git godot-4.5.1
cd godot-4.5.1
git apply /path/to/this/source/engine_mod.patch

# 2) 用「存储 key」编译导出模板（K_embed，与游戏内 .data 数组一致）
#    Windows cmd:
set SCRIPT_AES256_ENCRYPTION_KEY=d9b0738fba4a2cf4e3cac402985f0403a84991494c789b424c2e76ea9aea6966
scons platform=windows target=template_release arch=x86_64 use_mingw=yes -j%NUMBER_OF_PROCESSORS%
#    产物: bin/godot.windows.template_release.x86_64.exe
```

> 亦可使用 `build_template.bat` 一键完成上述步骤（自动 clone / 打补丁 / scons）。

## 3. 游戏导出

### 导出环境

- 编辑器: [Godot 4.5.1 stable 官方编辑器](https://github.com/godotengine/godot/releases/tag/4.5.1-stable)

### 导出指令

```bash
# 1) 进入本 source 目录（Godot 工程根，含 project.godot）

# 2) 写入导出凭证（Godot 4.5 起，加密 key 只从该文件读取，export_presets.cfg 中的字段不生效！）
#    路径: .godot/export_credentials.cfg   内容:
#      [preset.0]
#      script_encryption_key="c37d17d92e24f590594f796cb34a08b0b61efe4700fef355ff02a5ee6b5c6deb"
#    （即 K_export = T(K_embed)，与模板内 key 变换 real[i]=((stored[(i+31)%32]^0xA5)+i)&0xFF 对应）

# 3) headless 导出（或用编辑器 GUI: 项目 -> 导出 -> Windows Desktop）
Godot_v4.5.1-stable_win64_console.exe --headless --path . --export-release "Windows Desktop" ../attachments/snake50000.exe
```

`export_presets.cfg` 中的 `custom_template/release` 需指向第 2 步编译出的模板路径。

## 4. flag 复算（出题人工具）

```bash
python compute_flag.py
# KEY : sn4k3-50000-g0d0t-2026
# FLAG: flag{f54cc4Tnkcf74dTdcT4974f9}
```

flag 由游戏内 PRNG 算法现场铸造，修改 `scripts/flag_manager.gd` 中的 KEY 分片后
用本脚本重算并登记平台即可。

## 密钥与安全说明

- `K_embed`（编译进模板）与 `K_export`（导出加密用）为一对，经 `engine_mod.patch`
  中的线性变换 T 关联；直接从二进制提取的 key（K_embed）无法解密，属题目设计的一部分
- 本仓库为赛前私有仓库，含完整密钥与官方题解，请勿在比赛结束前外传
