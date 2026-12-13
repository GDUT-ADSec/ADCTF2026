#!/bin/bash
# 构建 badge
# 注意：修改编译选项会改变 backdoor 地址，solve.py 里的地址需要同步更新
set -e

gcc -o badge badge.c \
    -no-pie -fno-stack-protector -O0 -s \
    -fcf-protection=none -Wno-stringop-overflow

echo "[+] build ok"
checksec --file=badge || true
echo "--- 谁在调 system ---"
objdump -d --no-show-raw-insn badge | grep -B4 'call.*<system@plt>' || true
