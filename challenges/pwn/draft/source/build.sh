#!/bin/bash
set -e

# 固定 libc 在 attachments/ 中，构建时复制到当前目录
[ -f ld-linux-x86-64.so.2 ] || cp ../attachments/ld-linux-x86-64.so.2 ../attachments/libc.so.6 .

gcc -o draft draft.c \
    -no-pie -fno-stack-protector -O0 \
    -fcf-protection=none -Wno-stringop-overflow

# 固定 libc，把解释器指向同目录的 2.35 ld
patchelf --set-interpreter ./ld-linux-x86-64.so.2 \
         --set-rpath . ./draft

echo "[+] build ok"
checksec --file=draft || true
echo "--- gadgets ---"
ROPgadget --binary draft 2>/dev/null | grep -E 'pop rdi ; ret$|: ret$'
echo "--- plt/got ---"
objdump -d draft | grep -E '<(puts|read)@plt>:'
objdump -R draft | grep -E 'puts|read'
