#!/bin/sh
# Ubuntu 22.04 的 socat 1.7.4.1 会把监听 socket / 连接 socket 一起继承给子进程，
# 于是程序一启动 fd 3、4 就被占着，ORW 里的 open() 不会返回 3。
# 这里在 exec 之前把它们关掉，保证对外行为干净。
# 注意：不要关到 fd 10 —— sh 自己会用 fd 10 读脚本。
for fd in 3 4 5 6 7 8 9; do
    eval "exec $fd<&-" 2>/dev/null
done

exec timeout 60 /home/ctf/draft
