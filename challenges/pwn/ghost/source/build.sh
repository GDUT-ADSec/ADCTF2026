#!/bin/bash
set -e

# 固定 libc 在 attachments/ 中，构建时复制到当前目录
[ -f ld-linux-x86-64.so.2 ] || cp ../attachments/ld-linux-x86-64.so.2 ../attachments/libc.so.6 .

gcc -o ghost ghost.c \
    -fPIE -pie -Wl,-z,relro,-z,now \
    -fno-stack-protector -O0 -s -fcf-protection=none

patchelf --set-interpreter ./ld-linux-x86-64.so.2 \
         --set-rpath . ./ghost

echo "[+] build ok"
checksec --file=ghost || true
objdump -R ghost | grep -E 'free|malloc|atoi|write'
