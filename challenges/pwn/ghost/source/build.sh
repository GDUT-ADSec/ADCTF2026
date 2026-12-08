#!/bin/bash
set -e

# 固定 libc 以附件（ghost.zip）形式提供；新克隆先解出来
[ -f ld-linux-x86-64.so.2 ] || unzip -o ghost.zip

gcc -o ghost ghost.c \
    -fPIE -pie -Wl,-z,relro,-z,now \
    -fno-stack-protector -O0 -s -fcf-protection=none

patchelf --set-interpreter ./ld-linux-x86-64.so.2 \
         --set-rpath . ./ghost

echo "[+] build ok"
checksec --file=ghost || true
objdump -R ghost | grep -E 'free|malloc|atoi|write'
