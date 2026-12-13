#!/bin/sh
set -e

# 把运行时传入的 FLAG 写到 /flag（docker run -e FLAG=... 或 compose 的 environment）
flag_value="$FLAG"
if [ -z "$flag_value" ]; then
    flag_value='flag{please_change_me}'
fi

# 已通过挂载方式提供 /flag 时不覆盖，否则按环境变量写入
if [ ! -s /flag ]; then
    printf '%s' "$flag_value" > /flag
    chmod 444 /flag
fi

# 交还给官方镜像入口，保持 Apache 原有启动行为
exec docker-php-entrypoint "$@"
