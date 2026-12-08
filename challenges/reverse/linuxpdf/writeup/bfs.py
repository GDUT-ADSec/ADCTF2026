#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""bfs.py -- 从 dump 出来的迷宫求 WASD 路径

用法:
    python bfs.py <dumpmaze 的路径>

唯一参数就是 dumpmaze 出的迷宫文件。支持两种格式，自动识别:
  * 2500 字节原始数据（直接是 50x50 的格子内容）
  * 50 行、每行 50 字符的文本网格

判定规则与 challenge.c 的 move() 严格一致:
  * 起点固定 (1,1)，move() 不校验起点格
  * 每步先移动再检查，目标格必须是 '_'、'a'-'z' 或 '@'
  * '@' 只作终点，最后一步必须落在 '@' 上
"""

import sys
from collections import deque

WIDTH = HEIGHT = 50
MAZE_LEN = WIDTH * HEIGHT
START = (1, 1)

DIRS = (("W", -1, 0), ("S", 1, 0), ("A", 0, -1), ("D", 0, 1))


def load(path):
    """读 dump 出来的迷宫，统一成 2500 字节。"""
    with open(path, "rb") as f:
        raw = f.read()

    # 文本网格：去掉换行和行尾空白后正好 2500 字节
    if b"\n" in raw or b"\r" in raw:
        grid = b"".join(line.strip() for line in raw.splitlines())
        if len(grid) == MAZE_LEN:
            return grid
        sys.exit("[-] 文本网格去掉换行后是 %d 字节，应为 %d"
                 % (len(grid), MAZE_LEN))

    # 原始数据：允许前后有别的字节，取其中 2500 字节
    if len(raw) < MAZE_LEN:
        sys.exit("[-] %s 只有 %d 字节，不够 %d" % (path, len(raw), MAZE_LEN))
    if len(raw) > MAZE_LEN:
        grid = raw[:MAZE_LEN]
        if not _plausible(grid):
            sys.exit("[-] %s 是 %d 字节，不像 50x50 迷宫" % (path, len(raw)))
        return grid
    return raw


def _plausible(grid):
    """粗判一段数据是不是迷宫：可打印字符要占绝大多数。"""
    printable = sum(1 for b in grid if 0x20 <= b <= 0x7E)
    return printable > MAZE_LEN * 0.95


def is_road(cell):
    """复刻 C 里的 is_road: 只认 '_' 和 'a'-'z'。"""
    return cell == ord("_") or (ord("a") <= cell <= ord("z"))


def bfs(grid):
    """从 (1,1) 出发找一条到 '@' 的 WASD 路径。"""
    goals = {i for i, b in enumerate(grid) if b == ord("@")}
    if not goals:
        return None

    start = START[0] * WIDTH + START[1]
    if start in goals:
        return ""

    queue = deque([(START[0], START[1], "")])
    seen = {start}
    while queue:
        row, column, path = queue.popleft()
        for key, dr, dc in DIRS:
            nr, nc = row + dr, column + dc
            if not (0 <= nr < HEIGHT and 0 <= nc < WIDTH):
                continue
            idx = nr * WIDTH + nc
            if idx in seen:
                continue
            cell = grid[idx]
            if not is_road(cell) and cell != ord("@"):
                continue
            if idx in goals:
                return path + key
            seen.add(idx)
            queue.append((nr, nc, path + key))
    return None


def simulate(grid, path):
    """逐字节复刻 move()，确认路径真能过。"""
    row, column = START
    delta = {d[0]: (d[1], d[2]) for d in DIRS}
    for step in path:
        d = delta.get(step)
        if d is None:
            return False
        nr, nc = row + d[0], column + d[1]
        if not (0 <= nr < HEIGHT and 0 <= nc < WIDTH):
            return False
        cell = grid[nr * WIDTH + nc]
        if not is_road(cell) and cell != ord("@"):
            return False
        row, column = nr, nc
    return grid[row * WIDTH + column] == ord("@")


def main():
    if len(sys.argv) != 2:
        sys.exit("用法: python bfs.py <dumpmaze 的路径>")

    grid = load(sys.argv[1])
    path = bfs(grid)
    if path is None:
        sys.exit("[-] 无解：没有从 (1,1) 到 '@' 的通路")

    if not simulate(grid, path):
        sys.exit("[-] 路径与 move() 判定不一致")

    print(path)


if __name__ == "__main__":
    main()
