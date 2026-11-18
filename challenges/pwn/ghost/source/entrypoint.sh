#!/bin/sh
set -e

ulimit -c 0 2>/dev/null || true

FLAG="$A1CTF_FLAG"
if [ -z "$FLAG" ]; then
    FLAG='flag{local_test_flag}'
fi

printf '%s\n' "$FLAG" > /flag
chmod 400 /flag
chown root:root /flag 2>/dev/null || true

cd /home/ctf

exec socat TCP-LISTEN:10006,reuseaddr,fork EXEC:"timeout 60 /home/ctf/ghost",stderr
