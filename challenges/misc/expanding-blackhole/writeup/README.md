# 膨胀的黑洞

众所周知，Unix 系系统里面存在一个黑洞，能够吃掉你所有的输出。

诶不对，我的黑洞怎么越来越大了？？？

容器服务提供的地址和端口需要通过 ssh 连接，假设容器提供的为 `1.2.3.4:1337`，则应当使用 `ssh root@1.2.3.4 -p1337` 进行连接，用户密码为 `toor`

> 难度: Easy

> 出题人: Luminoria

## Writeup

很简单的一个题，其实就是在考如果 `/dev/null` 没了怎么重建

首先先看一下我们目前的环境，题目既然提到了黑洞（`/dev/null`），我们先看看这个东西现在是什么样的，跑一个 `ls -la /dev/null`

![](./images/Snapzy_2026-11-15_02-35-50_126.png)

发现居然有大小，尝试 `rm` 一下还会回来，这时候就要看看系统里跑了什么牛鬼蛇神了

一般我们采用 `ps aux` 命令来看我们的系统目前运行了什么东西，发现只有两行，且明明是 `aux`，却不输出用户名

![](./images/Snapzy_2026-11-15_02-32-42_103.png)

所以合理怀疑 `ps` 有问题，可以确认一下，这里用 `ls -la /bin` 确认，发现在这个 alpine 环境中大多数命令都是由 `busybox` 提供的，但是 `ps` 不是

![](./images/Snapzy_2026-11-15_02-33-30_600.png)

如果你好奇去 `cat` 一下，可以发现是一个脚本

![](./images/Snapzy_2026-11-15_02-34-27_419.png)

但就像我说的，有 `busybox`，那就跑一下 `busybox` 的 `ps` 就好了，来一个 `busybox ps aux`，原形毕露了

![](./images/Snapzy_2026-11-15_02-35-14_318.png)

有两个东西，一个是 `writer`，一个是 `watchd.sh`，但其实 `writer` 是个烟雾弹，它不起任何作用，你把它 kill 了也仍然在写入 `/dev/null`

看一下这个脚本是什么内容

```bash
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
    elif [ -e /dev/null ]; then
        dd if=/dev/zero bs=1M count=1 2>/run/watchd.log >>/dev/null
    fi
    sleep 1
done
```

发现我们还不能直接停掉它，不然没人给我们发 flag，所以就只能一条龙了

至于解题上没什么难的，直接跑就行

```bash
rm -f /dev/null && mknod /dev/null c 1 3 && chmod 666 /dev/null
```

最终 flag 会输出到终端会话中

![](./images/Snapzy_2026-11-15_02-41-02_381.png)
