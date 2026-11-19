#!/bin/bash
set -e

# -Wl,-z,now: 关键。
# 栈迁移后 rsp 落在 .bss，若 system@plt 尚未绑定，_dl_runtime_resolve_xsavec
# 会在 rsp 下方分配 xsave 区（本机 ~0x9e0 字节），bss 空间不够就直接 SIGSEGV。
gcc -o bastion bastion.c \
    -no-pie -fno-stack-protector -O0 -s \
    -fcf-protection=none -Wno-stringop-overflow \
    -Wl,-z,now

echo "[+] build ok"
checksec --file=bastion || true
echo "--- 关键地址（stripped，只能用 objdump）---"
objdump -d --no-show-raw-insn bastion | grep -E 'call.*<(read|system)@plt>' || true
