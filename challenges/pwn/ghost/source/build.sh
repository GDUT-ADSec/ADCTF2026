#!/bin/bash
set -e

gcc -o ghost ghost.c \
    -no-pie -fno-stack-protector -O0 -s -fcf-protection=none

patchelf --set-interpreter ./ld-linux-x86-64.so.2 \
         --set-rpath . ./ghost

echo "[+] build ok"
checksec --file=ghost || true
objdump -R ghost | grep -E 'free|malloc|atoi|write'
