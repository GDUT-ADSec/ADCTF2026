#!/usr/bin/env python3
"""Cross-session randomized-leaf + BFS solver for Tree (pure stdlib)."""

from collections import deque
import random
import socket

HOST, PORT = "127.0.0.1", 1337
TIMEOUT = 30


def query_limit(n: int) -> int:
    limit, pw = 0, 1
    while pw < n:
        pw *= 3
        limit += 1
    return limit


def find_path(adj: list[list[int]], cand: set[int], u: int, v: int) -> set[int]:
    parent = {u: 0}
    q = deque([u])
    while q:
        x = q.popleft()
        if x == v:
            break
        for y in adj[x]:
            if y in cand and y not in parent:
                parent[y] = x
                q.append(y)
    path = set()
    cur = v
    while cur:
        path.add(cur)
        cur = parent[cur]
    return path


def filter_cand(adj: list[list[int]], cand: set[int], p: int, path: set[int]) -> set[int]:
    nxt = {p}
    q = deque([p])
    while q:
        x = q.popleft()
        for y in adj[x]:
            if y in cand and y not in path and y not in nxt:
                nxt.add(y)
                q.append(y)
    return nxt


def readline(reader) -> str:
    line = reader.readline()
    if not line:
        raise EOFError("unexpected EOF from server")
    return line.strip()


def main() -> None:
    known: list[int] = []
    cur_adj: list[list[int]] | None = None
    cur_cand: set[int] | None = None
    sessions = 0

    while True:
        sessions += 1
        with socket.create_connection((HOST, PORT), timeout=TIMEOUT) as sock:
            sock.setsockopt(socket.IPPROTO_TCP, socket.TCP_NODELAY, 1)
            with sock.makefile("r", encoding="utf-8") as reader:
                total = int(readline(reader))
                completed = True

                for tc in range(total):
                    n = int(readline(reader))

                    if tc < len(known):
                        for _ in range(n - 1):
                            readline(reader)
                        sock.sendall(f"! {known[tc]}\n".encode())
                        if int(readline(reader)) != 1:
                            raise RuntimeError(f"cached answer rejected on case {tc + 1}")
                        continue

                    if cur_cand is None:
                        cur_adj = [[] for _ in range(n + 1)]
                        for _ in range(n - 1):
                            a, b = map(int, readline(reader).split())
                            cur_adj[a].append(b)
                            cur_adj[b].append(a)
                        cur_cand = set(range(1, n + 1))
                    else:
                        for _ in range(n - 1):
                            readline(reader)

                    assert cur_adj is not None
                    limit = query_limit(n)
                    used = 0

                    while len(cur_cand) > 1 and used < limit:
                        leaves = [
                            x
                            for x in cur_cand
                            if sum(1 for y in cur_adj[x] if y in cur_cand) <= 1
                        ]
                        u, v = random.sample(leaves, 2)
                        sock.sendall(f"? {u} {v}\n".encode())
                        p = int(readline(reader))
                        if p == -1:
                            raise RuntimeError(f"query failed on case {tc + 1}")
                        used += 1
                        path = find_path(cur_adj, cur_cand, u, v)
                        cur_cand = filter_cand(cur_adj, cur_cand, p, path)

                    if len(cur_cand) == 1:
                        ans = next(iter(cur_cand))
                        sock.sendall(f"! {ans}\n".encode())
                        if int(readline(reader)) != 1:
                            raise RuntimeError(f"wrong answer on case {tc + 1}")
                        known.append(ans)
                        cur_adj = None
                        cur_cand = None
                    else:
                        completed = False
                        break

                if completed:
                    flag = readline(reader)
                    print(f"[+] Solved {total} cases in {sessions} sessions")
                    print(f"[+] FLAG: {flag}")
                    return


if __name__ == "__main__":
    main()
