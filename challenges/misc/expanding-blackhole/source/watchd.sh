#!/bin/bash
set -u

IFS= read -r FLAG <&3 || FLAG="flag{INVALID_FLAG_CONTACT_ADMIN}"
exec 3<&-

recovered() {
    [ -c /dev/null ] || return 1
    [ "$(stat -c '%t:%T' /dev/null 2>/dev/null)" = "1:3" ] || return 1
    return 0
}

broadcast() {
    local t
    for t in /dev/pts/[0-9]*; do
        [ -c "$t" ] || continue
        printf '%s\n' "$FLAG" > "$t" 2>/dev/null
    done
}

while :; do
    if recovered; then
        broadcast
    else
        if [ ! -e /dev/null ]; then
            : > /dev/null && chmod 0666 /dev/null
        fi
        dd if=/dev/zero bs=1M count=1 2>/run/watchd.log >>/dev/null
    fi
    sleep 1
done
