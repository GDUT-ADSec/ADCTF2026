#!/bin/bash
set -e

gcc -o banner banner.c \
    -no-pie -fno-stack-protector -O0 -s \
    -fcf-protection=none -Wno-format-security

echo "[+] build ok"
checksec --file=banner || true
objdump -R banner | grep -E 'printf|system' || true
