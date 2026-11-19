#!/bin/sh
set -e

ulimit -c 0 2>/dev/null || true

# 动态 flag：平台通过 A1CTF_FLAG 注入，每队不同
# 注意：不要写成 "${A1CTF_FLAG:-flag{xxx}}"，里面的 } 会截断默认值
FLAG="$A1CTF_FLAG"
if [ -z "$FLAG" ]; then
    FLAG='flag{local_test_flag}'
fi

printf '%s\n' "$FLAG" > /flag
chmod 400 /flag
chown root:root /flag 2>/dev/null || true

cd /home/ctf

exec socat TCP-LISTEN:10005,reuseaddr,fork EXEC:"/home/ctf/run.sh",stderr
