# 前置算法: 拓扑排序, 树的遍历, 重心相关知识点
# 代码中加入了简单的注释, 了解上述算法之后应该能很简单地和题解步骤对应起来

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