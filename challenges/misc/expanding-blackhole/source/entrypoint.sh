#!/bin/bash
set -u

if [ -z "${FLAG:-}" ]; then
    FLAG='flag{INVALID_FLAG_CONTACT_ADMIN}'
fi

log() { printf '[init] %s\n' "$*"; }

# ---------------------------------------------------------------- ssh
mkdir -p /run/sshd
ssh-keygen -A >/dev/null 2>&1
echo 'root:toor' | chpasswd

# ---------------------------------------------------------------- 兜底
if [ ! -c /dev/null ]; then
    rm -f /dev/null
    mknod /dev/null c 1 3 2>/dev/null || true
    chmod 0666 /dev/null 2>/dev/null || true
fi

# ---------------------------------------------------------------- 进程
/usr/sbin/writer >>/dev/null 2>&1 &
log "Writer launched."

rm -f /dev/null
touch /dev/null
chmod 0666 /dev/null
log "/dev/null -> $(ls -l /dev/null 2>/dev/null)"

# flag 走 fd 3 传给 watchd：不进 argv、不进环境变量，随后立刻 unset
exec 3<<<"$FLAG"
unset FLAG
/usr/local/sbin/watchd 0<&- 3<&3 >>/run/watchd.out 2>&1 &
log "watchd launched (pid $!)"
exec 3<&-

cat /etc/motd > /dev/console 2>&1 || true

exec /usr/sbin/sshd -D -e
