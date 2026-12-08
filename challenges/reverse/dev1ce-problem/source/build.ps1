<#
  dev1ceProblem - one-shot build
  ------------------------------
  1. Prepare SDL2 (download once, pinned by SHA-256)
  2. Generate flags/materials -> master assets -> stego -> build-time headers/rc
  3. windres the resources, statically link a single-file exe
  4. Encrypt core.dat, assemble attachments/, run acceptance tests

  Usage: powershell -ExecutionPolicy Bypass -File source/build.ps1 [-SkipAssets] [-SkipVerify]
#>
param(
    [switch]$SkipAssets,
    [switch]$SkipVerify
)

$ErrorActionPreference = 'Stop'
$source = $PSScriptRoot
$root = Split-Path -Parent $source
$build = Join-Path $source 'build'
$objDir = Join-Path $build 'obj'
$genDir = Join-Path $build 'gen'
$sdlRoot = Join-Path $source 'third_party\sdl2\SDL2-2.30.9\x86_64-w64-mingw32'

New-Item -ItemType Directory -Force -Path $build, $objDir, $genDir | Out-Null

function Step($title) { Write-Host "`n== $title ==" -ForegroundColor Cyan }
function Run($exe, [string[]]$argv) {
    & $exe @argv
    if ($LASTEXITCODE -ne 0) { throw "$exe failed (exit $LASTEXITCODE)" }
}

$python = (Get-Command python).Source
$gxx = (Get-Command g++).Source
$windres = (Get-Command windres).Source

$sdlLibs = @(
    '-lmingw32', '-lSDL2main', '-lSDL2', '-lz',
    '-lsetupapi', '-limm32', '-lole32', '-loleaut32', '-luuid', '-lwinmm', '-lversion',
    '-luser32', '-lgdi32', '-lshell32', '-ladvapi32', '-lcfgmgr32', '-lhid'
)

Step '1/6 prepare SDL2'
Run $python @((Join-Path $source 'tools\fetch_sdl2.py'))
if (-not (Test-Path (Join-Path $sdlRoot 'lib\libSDL2.a'))) { throw "SDL2 missing: $sdlRoot" }

Step '2/6 assets + stego'
Run $python @((Join-Path $source 'tools\gen_secrets.py'))
if (-not $SkipAssets) {
    Run $python @((Join-Path $source 'tools\gen_assets.py'))
    Run $python @((Join-Path $source 'tools\embed_stego.py'))
}
Run $python @((Join-Path $source 'tools\gen_header.py'))
Run $python @((Join-Path $source 'tools\gen_resources_rc.py'))

Step '3/6 compile resources'
$rcPath = Join-Path $genDir 'resources.rc'
$resObj = Join-Path $objDir 'resources.o'
& $windres --codepage=65001 -O coff -i $rcPath -o $resObj
if ($LASTEXITCODE -ne 0) { throw "windres failed" }

Step '4/6 link exe'
$outExe = Join-Path $root 'attachments\dev1ceProblem.exe'
$gameSources = Get-ChildItem (Join-Path $source 'game') -Filter *.cpp | ForEach-Object { $_.FullName }
$gxxArgs = @(
    '-std=c++17', '-O2', '-DNDEBUG', '-Wall', '-Wextra',
    '-I' + (Join-Path $source 'game'),
    '-I' + (Join-Path $sdlRoot 'include\SDL2')
) + $gameSources + @(
    $resObj,
    '-L' + (Join-Path $sdlRoot 'lib')
) + $sdlLibs + @(
    '-mwindows', '-static', '-static-libgcc', '-static-libstdc++', '-s',
    '-o', $outExe
)
Run $gxx $gxxArgs
$size = [math]::Round((Get-Item $outExe).Length / 1MB, 2)
Write-Host "output: $outExe ($size MB)"

Step '4/6b build organizer tools (headless shots / bot / tests)'
$toolsArgs = @(
    '-std=c++17', '-O2', '-Wall', '-Wextra',
    '-I' + (Join-Path $source 'game'),
    '-I' + (Join-Path $sdlRoot 'include\SDL2'),
    (Join-Path $source 'tests\tools.cpp'),
    (Join-Path $source 'game\render.cpp'),
    (Join-Path $source 'game\game_core.cpp'),
    (Join-Path $source 'game\logic.cpp'),
    (Join-Path $source 'game\sha256.cpp'),
    (Join-Path $source 'game\png.cpp'),
    (Join-Path $source 'game\assets.cpp'),
    $resObj,
    '-L' + (Join-Path $sdlRoot 'lib')
) + $sdlLibs + @(
    '-static', '-static-libgcc', '-static-libstdc++',
    '-o', (Join-Path $build 'tools.exe')
)
Run $gxx $toolsArgs

Step '5/6 encrypt core data + assemble attachments'
Run $python @((Join-Path $source 'tools\encrypt_core.py'))
Run $python @((Join-Path $source 'tools\assemble_attachments.py'))

Step '6/6 acceptance tests'
if (-not $SkipVerify) {
    Run $python @((Join-Path $source 'tools\verify.py'))
}

Write-Host "`nbuild finished." -ForegroundColor Green
exit 0
