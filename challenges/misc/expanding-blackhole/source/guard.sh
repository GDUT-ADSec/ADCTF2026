#!/bin/sh
set -u

if mount -t tmpfs -o remount,size=48M tmpfs /dev 2>/dev/null \
   || mount -o remount,size=48M /dev 2>/dev/null; then
    echo "[guard] /dev remounted to 48M"
else
    echo "[guard] /dev remount skipped (no CAP_SYS_ADMIN)"
fi

exec /usr/sbin/capsh \
    --drop=cap_sys_admin,cap_sys_ptrace,cap_sys_rawio,cap_sys_module,cap_syslog,cap_perfmon,cap_bpf,cap_checkpoint_restore,cap_setfcap,cap_setpcap \
    -- -c 'exec /usr/local/sbin/entrypoint.sh'
