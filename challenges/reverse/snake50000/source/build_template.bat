@echo off
chcp 65001 >nul
setlocal
rem ============================================================
rem  SNAKE-50000 自定义加密导出模板一键编译脚本
rem
rem  作用: 编译带内嵌 AES 密钥的 Godot 4.5.1 导出模板
rem        (官方模板不含密钥 -> 全加密 PCK 的游戏无法启动)
rem
rem  用法: tools\build_template.bat [源码目录]
rem        默认源码目录 C:\Users\djkl1\godot-4.5.1
rem
rem  前置: gcc (scoop install mingw) + python + git
rem  耗时: 首次编译约 20-60 分钟, 磁盘约 3-4 GB
rem ============================================================
set "SRC=%~1"
if "%SRC%"=="" set "SRC=C:\Users\djkl1\godot-4.5.1"
set "KEY=d9b0738fba4a2cf4e3cac402985f0403a84991494c789b424c2e76ea9aea6966"

echo [1/4] 检查工具链...
where gcc >nul 2>nul || (echo [X] 找不到 gcc ^(需要 mingw: scoop install mingw^) & exit /b 1)
gcc --version | findstr /i "gcc"
python --version
python -m pip show scons >nul 2>nul || (echo 安装 scons... & python -m pip install scons || exit /b 1)

echo [2/4] 获取 Godot 4.5.1 源码...
if exist "%SRC%\SConstruct" (
    echo     源码已存在: %SRC%
) else (
    git clone --depth 1 --branch 4.5.1-stable https://github.com/godotengine/godot.git "%SRC%" || (echo [X] clone 失败, 检查网络/代理 & exit /b 1)
)

echo [3/4] 应用引擎魔改补丁并编译模板 (密钥经环境变量注入, 预计 20-60 分钟)...
cd /d "%SRC%"
if exist "%~dp0engine_mod.patch" (
    git apply --check "%~dp0engine_mod.patch" 2>nul && git apply "%~dp0engine_mod.patch" && echo     补丁已应用
    git diff --quiet core/io/file_access_encrypted.cpp 2>nul || echo     [提示] 补丁已在位(或已应用)
)
set "SCRIPT_AES256_ENCRYPTION_KEY=%KEY%"
scons platform=windows target=template_release arch=x86_64 use_mingw=yes -j%NUMBER_OF_PROCESSORS%
if errorlevel 1 (echo [X] 编译失败, 把上面的报错发我 & exit /b 1)

echo.
echo [4/4] 编译产出:
if not exist "bin\godot.windows.template_release.x86_64.exe" (echo [X] 未找到产物 & exit /b 1)
dir "bin\godot.windows.template_release.x86_64.exe"

echo.
echo ============================================================
rem  重要: 模板内编译的是「混淆 key」(上面 KEY 变量), 导出时编辑器用的
rem  「真 key」必须填在 src\.godot\export_credentials.cfg 里(4.5 起新规,
rem  export_presets.cfg 里的 key 字段不生效!):
rem      [preset.0]
rem      script_encryption_key="c37d17d92e24f590594f796cb34a08b0b61efe4700fef355ff02a5ee6b5c6deb"
rem  两者的关系: real_key = T(stored), 见 tools/solve.py 的 key_transform()
echo  下一步: 把 src\export_presets.cfg 改为:
echo    custom_template/release="%SRC:\=/%/bin/godot.windows.template_release.x86_64.exe"
echo    encrypt_pck=true
echo    encrypt_directory=true
echo  并确认 src\.godot\export_credentials.cfg 已写入真 key, 然后重新导出并冒烟测试。
echo ============================================================
endlocal
