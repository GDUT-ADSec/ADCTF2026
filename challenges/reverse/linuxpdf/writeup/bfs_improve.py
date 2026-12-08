#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""bfs_improve.py -- 求 WASD 路径，并把迷宫和路径一起打印出来

用法:
    python bfs_improve.py <dumpmaze 的路径>

唯一参数就是 dumpmaze 出的迷宫文件。支持两种格式，自动识别:
  * 2500 字节原始数据（直接是 50x50 的格子内容）
  * 50 行、每行 50 字符的文本网格

判定规则与 challenge.c 的 move() 严格一致:
  * 起点固定 (1,1)，move() 不校验起点格
  * 每步先移动再检查，目标格必须是 '_'、'a'-'z' 或 '@'
  * '@' 只作终点，最后一步必须落在 '@' 上

输出:
  1. 叠加图。走过的格子换成方向符号，易混淆的字符左右各加一个空格
     * 实际走过的格子用 ↗ ↙ ↖ ↘ 表示进出方向
     * 起点标 S，终点标 E
  2. 路径按 50 步一行折行，同时给出总步数
"""

import sys
from collections import deque

WIDTH = HEIGHT = 50
MAZE_LEN = WIDTH * HEIGHT
START = (1, 1)

DIRS = (("W", -1, 0), ("S", 1, 0), ("A", 0, -1), ("D", 0, 1))

# 每个格子画出"进来的方向 + 出去的方向"，比单个字母直观
ARROW = {
    "W": "↑",   # ↑
    "S": "↓",   # ↓
    "A": "←",   # ←
    "D": "→",   # →
}


def load(path):
    """读 dump 出来的迷宫，统一成 2500 字节。"""
    with open(path, "rb") as f:
        raw = f.read()

    if b"\n" in raw or b"\r" in raw:
        grid = b"".join(line.strip() for line in raw.splitlines())
        if len(grid) == MAZE_LEN:
            return grid
        sys.exit("[-] 文本网格去掉换行后是 %d 字节，应为 %d"
                 % (len(grid), MAZE_LEN))

    if len(raw) < MAZE_LEN:
        sys.exit("[-] %s 只有 %d 字节，不够 %d" % (path, len(raw), MAZE_LEN))
    if len(raw) > MAZE_LEN:
        grid = raw[:MAZE_LEN]
        if not _plausible(grid):
            sys.exit("[-] %s 是 %d 字节，不像 50x50 迷宫" % (path, len(raw)))
        return grid
    return raw


def _plausible(grid):
    printable = sum(1 for b in grid if 0x20 <= b <= 0x7E)
    return printable > MAZE_LEN * 0.95


def is_road(cell):
    return cell == ord("_") or (ord("a") <= cell <= ord("z"))


def bfs(grid):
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


def render(grid, path):
    """把迷宫画成 50 行，走过的格子换成箭头，起点 S、终点 E。"""
    cells = [[chr(grid[r * WIDTH + c]) for c in range(WIDTH)]
             for r in range(HEIGHT)]

    delta = {d[0]: (d[1], d[2]) for d in DIRS}
    row, column = START
    cells[row][column] = "S"
    for step in path:
        dr, dc = delta[step]
        row, column = row + dr, column + dc
        cells[row][column] = ARROW[step]
    # 终点优先，覆盖掉最后一步的箭头
    cells[row][column] = "E"

    return [(" ".join(line)).rstrip() for line in cells]


def main():
    if len(sys.argv) != 2:
        sys.exit("用法: python bfs_improve.py <dumpmaze 的路径>")

    grid = load(sys.argv[1])
    path = bfs(grid)
    if path is None:
        sys.exit("[-] 无解：没有从 (1,1) 到 '@' 的通路")

    if not simulate(grid, path):
        sys.exit("[-] 路径与 move() 判定不一致")

    for line in render(grid, path):
        print(line)

    print()
    print("步数: %d" % len(path))
    print("起点: %s  终点: (%d, %d)" % (START, START[0] + 0, START[1]))
    print()
    print("路径:")
    for i in range(0, len(path), 50):
        print(path[i:i + 50])


if __name__ == "__main__":
    main()
