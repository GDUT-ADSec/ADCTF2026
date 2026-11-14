#!/bin/bash
set -u

if [ -z "${FLAG:-}" ]; then
    FLAG='flag{INVALID_FLAG_CONTACT_ADMIN}'
fi

log() { printf '[init] %s\n' "$*"; }

mkdir -p /run/sshd
ssh-keygen -A >/dev/null 2>&1
echo 'root:toor' | chpasswd

if mount -t tmpfs -o remount,size=48M tmpfs /dev 2>/dev/null \
   || mount -o remount,size=48M /dev 2>/dev/null; then
    log "Remounted /dev to 48M"
else
    log "Unable to remount /dev to 48M, continuing anyway"
fi

if [ ! -c /dev/null ]; then
    rm -f /dev/null
    mknod /dev/null c 1 3 2>/dev/null || true
    chmod 0666 /dev/null 2>/dev/null || true
fi

/usr/sbin/writer >>/dev/null 2>&1 &
log "Writer launched."

bash /usr/local/share/devnull/break.sh

exec 3<<<"$FLAG"
unset FLAG
bash /usr/local/sbin/watchd.sh 3<&3 0<&- >>/run/watchd.out 2>&1 &
log "watchd launched."
exec 3<&-

cat /etc/motd > /dev/console 2>&1 || true

exec /usr/sbin/sshd -D -e
