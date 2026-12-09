#!/bin/sh
set -e

ulimit -c 0 2>/dev/null || true

# 平台通过 A1CTF_FLAG 注入每队独立的 flag
printf '%s\n' "$A1CTF_FLAG" > /flag
chmod 400 /flag
chown root:root /flag 2>/dev/null || true

cd /home/ctf

exec socat TCP-LISTEN:10006,reuseaddr,fork EXEC:"timeout 60 /home/ctf/ghost",stderr
