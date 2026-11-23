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

def solve():
    n = next(it)
    g = [[] for _ in range(n + 1)]
    for _ in range(n - 1):
        u, v = next(it), next(it)
        g[u].append(v)
        g[v].append(u)
    

if __name__ == "__main__":
    io = remote(HOST, PORT)
    it = readi(io)
    for _ in range(next(it)):
        solve()
    print(io.recvall())
    io.close()