#!/bin/bash
set -e

gcc -o plugin plugin.c \
    -no-pie -fno-stack-protector -O0 -s \
    -fcf-protection=none

echo "[+] build ok"
checksec --file=plugin || true
