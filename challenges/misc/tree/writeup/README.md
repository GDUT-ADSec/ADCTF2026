# Tree 题解

## TCP 远程连接教学

Python 可以使用标准库 `socket` 进行 TCP 通信. 在 CTF 中, 也可以用 `pwntools` 简化按行收发数据的操作. 它虽然常用于 Pwn 题, 但同样适合这类交互题.

先安装 `pwntools`:

```sh
pip install pwntools
```

如果题目给出的连接命令是 `nc HOST PORT`, 在 Python 里用 `remote(HOST, PORT)` 获取一个支持类 `pwnlib.tubes.sock` 和类 `pwnlib.tubes.tube` 所有方法的对象. `HOST` 是服务器地址, `PORT` 是整数端口号. 

| 接口 | 作用 |
| --- | --- |
| `remote(HOST, PORT)` | 连接远端 TCP 服务。 |
| `process("./judge")` | 启动本地程序，通过它的输入和输出进行交互。 |
| `io.send(data)` | 直接发送数据，保留原样。 |
| `io.sendline(data)` | 发送数据并在末尾补上换行符，适合发送 `? u v` 和 `! r`。 |
| `io.recv(n)` | 读取最多 `n` 个字节。有数据可读时就可以返回，因此一次可能只收到一部分。 |
| `io.recvn(n)` | 等到读满 `n` 个字节再返回，适合已知长度的数据。 |
| `io.recvline()` | 读取一行，默认保留行末的换行符。适合读取评测器按行发送的回复。 |
| `io.recvlines(n)` | 读取最多 `n` 行，返回一个列表。 |
| `io.recvuntil(b"> ")` | 一直读到指定标记，默认把标记也包含在返回值里。适合读取末尾没有换行的提示符。 |
| `io.sendafter(b"> ", data)` | 先调用 `recvuntil()` 读取提示符，再调用 `send()` 发送数据。 |
| `io.sendlineafter(b"> ", data)` | 先调用 `recvuntil()` 读取提示符，再调用 `sendline()` 发送一行。 |
| `io.recvall()` | 读取剩余数据，默认一直读到 EOF，然后关闭交互对象。适合在所有测试用例完成后读取最终输出。 |
| `io.interactive()` | 把交互交给终端，可以手动输入命令并查看服务端回复。 |
| `io.settimeout(3)` | 把后续接收操作的默认超时设为 3 秒。 |
| `io.close()` | 主动关闭连接或本地进程的交互对象。 |

解题时, 可以把发送 `? u v` 并读取回复的两行封装成 `que()`, 把提交 `! s` 并检查判定的部分封装成 `ans()`, 这样抽象比较方便. 所有测试用例都回答完毕之后, 可以用 `recvall()` 读取最后的输出 (**flag**). 

## 预期正解

使用 `nc` 连接靶机之后, 发现第二组测试就开始有 `1e5` 个点, 人类不可读, 考虑使用通用算法和自动与远端交互的脚本解决该题.

写好上面的 `que` 和 `ans` 函数之后, 这道题就剩下了纯粹的算法.

有一个性质, 就是如果询问路径 $(u, v)$, 而回答是 $p$, 那么 $p$ 一定在 $(u, v)$ 上, 而且隐藏点一定不在路径上的其它点上, 一定在 $p$ 和与 $p$ 相连的树块上.

首先很自然能想到的是, 因为原树每个点度数最多为 3, 因此如果有一个比较均衡的点, 可以把这个树分成三个大小差不多的子树, 然后通过一个询问去掉两个, 就能达到题目的限制, 而这个 "比较均衡的点", 明显是**树的重心** $c$.  
开始分类讨论, 以重心 $c$ 为当前根:

1. $c$ 的度为 1, 由于 $c$ 是重心, 这种情况一定是只剩下两个节点了, 此时直接询问就能得到答案;
2. $c$ 的度为 3, 此时树被分成三个子树 $u$, $v$, $w$, 假设 $u$ 和 $v$ 子树较大, 对 $u$ 和 $v$ 进行询问, 则回答又有两种情况:
    1. 回复是 $c$, 则隐藏点在 $c$ 以及 $w$ 子树上;
    2. 回复是 $u$, 则隐藏点在 $u$ 子树上; $v$ 同理.
3. $c$ 的度为 2, 此情况是情况 2. 的退化, 即回复是 $c$ 可以直接得到答案是 $c$.

主要情况是 2, 来讨论它的复杂度.

假设当前树的规模为 $m$ 个点, 令 $B = \lfloor (m - 1) / 3 \rfloor$, 目标是使一次询问把规模缩小到 $\lceil m / 3 \rceil$,  
最小的一棵子树最多只会有 $B$ 个点, 加上重心刚好符合我们的目标;  
但是最大的一棵子树最多会有接近 $m / 2$ 个点, 这很不对.  

考虑继续优化方案, 假设回复点是 $p$, 现在是 $u$, 表示隐藏点 $s$ 在 $u$ 子树上;  
如果询问点 $x$ 向 $u$ 子树内再深一点, 那么 $p$ 就更有可能是 $u$ 内的具体某个点, 这能极大削减子树大小, 想象一下, $x$ 到 $u$ 上那么多点, 只有一个点 $p$ 和它的非路径子树被保留下来了, 这明显是比 $u$ 的子树规模小的!  
那为了极致化这个缩减功能, 则 $x$ 一定是子树 $u$ 中的叶子.  

那么这个叶子应该怎么找呢?  
考虑 $x$ 从 $u$ 开始, 一步一步向某个子树走, 最后走到叶子上的过程;  
假设当前有两个方向, 如果这两个方向的大小都超过 $B$, 那么这个子树上至少会有 $2(B+1)+1 = 2B+3$ 个点, 这超过了重心的保证 $\lfloor m / 2 \rfloor$;  
因此一定有一个方向比 $B$ 小, 那么如果隐藏点落在那个方向上, 则已经达成了我们的目标, 而另一个更大的方向则不一定;  
所以我们只需要从 $u$ 开始, 一直往更大的子树走, 就能得到应该询问的叶子 $x$, 它能保证每次询问的规模缩减为 $B + 1 = \lceil m / 3 \rceil$.

于是我们达成了目标, 这题做完了, 时间复杂度 $O(n)$.

```py
# 前置算法: 拓扑排序, 树的遍历, 重心相关知识点
# 代码中加入了简单的注释, 了解上述算法之后应该能很简单地和题解步骤对应起来
# 只要觉得自己的代码是对的, 就可以不用考虑发生错误的情况 (

from pwn import remote

HOST, PORT = "127.0.0.1", 1337

def readi(io):
    while True:
        for w in io.recvline().split():
            yield int(w)

def que(io, it, u, v) -> int:
    io.sendline(f"? {u} {v}".encode())
    return next(it)

def ans(io, it, rt) -> None:
    io.sendline(f"! {rt}".encode())
    next(it)

def solve(io, it) -> None:
    n = next(it)
    g = [[] for _ in range(n + 1)]
    for _ in range(n - 1):
        u, v = next(it), next(it)
        g[u].append(v)
        g[v].append(u)

    curt = [i for i in range(1, n + 1)]
    alive = [True for _ in range(n + 1)]
    fa = [0 for _ in range(n + 1)]
    sz = [0 for _ in range(n + 1)]
    qid = [0 for _ in range(n + 1)]
    rid = 0

    def get_sz(x: int, y: int) -> tuple[int, int]:
        cnt = sz[y] if fa[y] == x else m - sz[x]
        return -cnt, y

    while len(curt) > 1:
        m = len(curt)
        rid += 1
        u, v = curt[0], curt[1]

        if m == 2:
            qid[u] = qid[v] = rid
        else:
            # 遍历, 拓扑排序, 根为 u
            ord = [u]
            fa[u] = 0
            for x in ord:
                sz[x] = 1
                for y in g[x]:
                    if alive[y] and y != fa[x]:
                        fa[y] = x
                        ord.append(y)
            for i in range(m - 1, 0, -1):
                x = ord[i]
                sz[fa[x]] += sz[x]

            # 找重心, 从根出发往重儿子走, 直到找到一个邻居子树大小都小于等于 m/2 的点
            cent = u
            while True:
                hson = next((y for y in g[cent] if alive[y] and fa[y] == cent and sz[y] > m // 2), 0)
                if hson == 0:
                    break
                cent = hson

            # 找到重心的两个较大的邻居, 然后找到叶子的路径
            hadj = sorted(get_sz(cent, y) for y in g[cent] if alive[y])
            qid[cent] = rid
            ends = []
            for _, x in hadj[:2]:
                f = cent
                while True:
                    qid[x] = rid
                    _, son = min((get_sz(x, y) for y in g[x] if alive[y] and y != f), default=(0, 0), )
                    if son == 0:
                        break
                    f, x = x, son
                ends.append(x)
            u, v = ends

        # 构建下一次询问的树
        p = que(io, it, u, v)
        nxtt = [p]
        fa[p] = 0
        for a in nxtt:
            for b in g[a]:
                if alive[b] and b != fa[a] and qid[b] != rid:
                    fa[b] = a
                    nxtt.append(b)
        for a in curt:
            alive[a] = False
        for a in nxtt:
            alive[a] = True
        curt = nxtt

    ans(io, it, curt[0])


if __name__ == "__main__":
    io = remote(HOST, PORT)
    it = readi(io)
    for _ in range(next(it)):
        solve(io, it)
    print(io.recvall())
    io.close()
```

## 预期歪解

仅讲述原理.

通过数次手动连接尝试, 可以稍微发现第一个样例的树和隐藏点都是固定的, 进而可以猜想所有测试样例的树和隐藏点都是固定的 (反正试一试不亏).

那么可以通过多次与远端交互来获取远大于 $\log n$ 级别的信息量.  
随便乱搞一些做法都是可以通过的, 比如用一个类似拓扑排序的做法, 询问中总有一个点的度数为 1, 获取回复后从树上剔除不可能的点, 这个做法是 $O(n)$ 询问的.  

由于这题的本意只是练习编写程序进行 TCP 通信, 因此对于算法部分不做要求, 没有卡这些解法.

审题人 xihale 提供了基于「跨重连 + 随机选叶子 + 基础 BFS」的完整另解, 详见 [xihale 题解](./xihale/README.md).

## 出题人 AI 使用说明

上面那个 pwntools 用法表.