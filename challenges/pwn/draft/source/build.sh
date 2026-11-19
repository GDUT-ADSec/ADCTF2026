#!/bin/bash
set -e

gcc -o draft draft.c \
    -no-pie -fno-stack-protector -O0 -s \
    -fcf-protection=none -Wno-stringop-overflow

# 固定 libc：把解释器指向同目录的 2.35 ld
patchelf --set-interpreter ./ld-linux-x86-64.so.2 \
         --set-rpath . ./draft

echo "[+] build ok"
checksec --file=draft || true
echo "--- gadgets ---"
ROPgadget --binary draft 2>/dev/null | grep -E 'pop rdi ; ret$|: ret$'
echo "--- plt/got ---"
objdump -d draft | grep -E '<(puts|read)@plt>:'
objdump -R draft | grep -E 'puts|read'
