# Uni_Fibonacci

## 思路详解

先执行一次文件程序，卡住了，没输出 flag ，初步想法一定是 output 卡住了，那我们的思路一定就是找到卡住的原因，然后修复

根据字符串 outputing flag,just a moment...反追关键函数，稍微逆一下

![](./images/image.png)

可以发现关键加密函数就位于 encry ，它内部还递归了自己

![](./images/image1.png)

继续追 encry2 发现内部有许多的混淆与加密，不过并没有看到导致卡住的原因

![](./images/image2.png)

继续跟踪不是良策

下面进行简单试探，观察执行流测试卡住的地方

试探思路其实也不高级，一次慢打断点 F8 观察是否有执行流或信号劫持的问题，或者观察哪一步不再能跳出函数了，就找到问题了，第二次在第一次找到的卡住位置的函数内部打断点测试

但是我们发现，一旦在 encry 后打断点 ida 直接和你爆了

![](./images/image3.png)

那么就来到了这道题的第一个难点，ida 为什么会爆呢，回看这个 encry 函数的参数

接受一个数字，一个状态量，结合递归函数，猜测是递归的层数太深了，做一个小测试，如图下断点

![](./images/image4.png)

![](./images/image5.png)

修改内存 n ，发现立刻输出，再度 F9 采取不修改值做对照， ida 依旧起飞

![](./images/image6.png)

这就证明了是递归算法的设计缺陷问题，递归层数太高，却没有优化，导致输出太慢（出题人：其实等4-5天就可以了，笑）

函数没有怎么重复的篡改执行流，最重要的是，并没有输入

那么，要怎么解这道题呢，当然静态分析可以，但是显然不是好方法，结合题目的提示，再去查找如何处理函数递归过深，了解到一个方法叫做记忆化，由此，我们获得了真正的解题路径

## 使用模拟框架并优化时间复杂度

对于没有输入会直接输出答案的题目，当然是直接跑一次就好，但是我们之前也提到是时间复杂度起飞了，完全没办法执行完，但是我们了解到模拟执行框架和记忆化

模拟框架功能非常强大，想学习的可以看一看网上的文章等，总而言之，使用它，我们可以在未知函数具体作用时，模拟文件执行，并加入我们自己的优化

出问题的地方在于递归时出现的多次重复运算，举例算 F3 = F2 + F1，F2 又要再算 F1 F0，使用模拟框架怎么优化? 我们通过 Unicorn 的代码执行 Hook，拦截递归函数内部对自身的 CALL，并利用 CACHE 缓存已经计算过的结果，在命中时直接返回即可

```py
import struct
import sys

import pefile

from capstone import Cs, CS_ARCH_X86, CS_MODE_64
from capstone.x86 import X86_OP_IMM, X86_INS_CALL, X86_INS_RET
from unicorn import Uc, UC_ARCH_X86, UC_MODE_64, UC_PROT_ALL, UC_HOOK_CODE
from unicorn.x86_const import (
    UC_X86_REG_RCX, UC_X86_REG_RDX, UC_X86_REG_RSP,
    UC_X86_REG_RAX, UC_X86_REG_RIP,
)

encry  = 0x1400016A8
cipher = 0x14000A180

FLAG_LEN     = 89
ROUNDS       = 8
KS_PER_ROUND = 12
INIT_change_when_encry     = 0x5A
round      = [56, 57, 58, 59, 60, 61, 62, 63]
GOLD         = 0x9E3779B97F4A7C15
M64          = (1 << 64) - 1

STACK = 0x30000000
STKSZ = 0x40000
SENT  = 0x40000000

pe   = pefile.PE("challenge.exe", fast_load=True)
BASE = pe.OPTIONAL_HEADER.ImageBase
IMG  = pe.get_memory_mapped_image()

md = Cs(CS_ARCH_X86, CS_MODE_64)
md.detail = True

body = []
for i in md.disasm(IMG[encry - BASE: encry - BASE + 0x200], encry):
    body.append(i)
    if i.id == X86_INS_RET:
        break

end = body[-1].address + body[-1].size

self_calls = {i.address: i.size for i in body
              if i.id == X86_INS_CALL and i.operands
              and i.operands[0].type == X86_OP_IMM
              and i.operands[0].imm == encry}

rets = {i.address for i in body if i.id == X86_INS_RET}

uc = Uc(UC_ARCH_X86, UC_MODE_64)
mb = BASE & ~0xFFF
uc.mem_map(mb, ((BASE + len(IMG) + 0xFFF) & ~0xFFF) - mb, UC_PROT_ALL)
uc.mem_write(BASE, IMG)
uc.mem_map(STACK, STKSZ, UC_PROT_ALL)
uc.mem_map(SENT, 0x1000, UC_PROT_ALL)
uc.mem_write(SENT, b"\xf4")

RSP0  = STACK + 0x20000
SPTR  = STACK + 0x30000
CACHE = {}
LOG   = []

hits = runs = 0


def on_code(uc, addr, size, _):
    global hits, runs

    if addr == encry:
        n   = uc.reg_read(UC_X86_REG_RCX) & 0xFFFFFFFF
        ptr = uc.reg_read(UC_X86_REG_RDX)
        LOG.append((n, uc.mem_read(ptr, 1)[0], ptr))
        return

    if addr in self_calls:
        n   = uc.reg_read(UC_X86_REG_RCX) & 0xFFFFFFFF
        ptr = uc.reg_read(UC_X86_REG_RDX)
        got = CACHE.get((n, uc.mem_read(ptr, 1)[0]))
        if got is not None:
            uc.reg_write(UC_X86_REG_RAX, got[0])
            uc.mem_write(ptr, bytes([got[1]]))
            uc.reg_write(UC_X86_REG_RIP, addr + size)
            hits += 1
        return

    if addr in rets:
        n, change_when_encry, ptr = LOG.pop()
        CACHE[(n, change_when_encry)] = (uc.reg_read(UC_X86_REG_RAX), uc.mem_read(ptr, 1)[0])
        runs += 1


uc.hook_add(UC_HOOK_CODE, on_code, begin=encry, end=end)


def run(n, change_when_encry):
    uc.mem_write(SPTR, bytes([change_when_encry]))
    rsp = RSP0 - 8
    uc.mem_write(rsp, struct.pack("<Q", SENT))
    uc.reg_write(UC_X86_REG_RCX, n)
    uc.reg_write(UC_X86_REG_RDX, SPTR)
    uc.reg_write(UC_X86_REG_RSP, rsp)
    uc.emu_start(encry, SENT)
    return uc.reg_read(UC_X86_REG_RAX), uc.mem_read(SPTR, 1)[0]


st = INIT_change_when_encry
ks = bytearray()

for r in range(ROUNDS):
    v, st = run(round[r], st)
    for j in range(KS_PER_ROUND):
        idx = r * KS_PER_ROUND + j
        m = v ^ ((st << 56) & M64) ^ (((idx + 1) * GOLD) & M64)
        m ^= m >> 33
        m = (m * 0xFF51AFD7ED558CCD) & M64
        m ^= m >> 33
        ks.append((m >> 24) & 0xFF)

blob = IMG[cipher - BASE: cipher - BASE + FLAG_LEN]
print(bytes(a ^ b for a, b in zip(blob, ks[:FLAG_LEN])).decode())
```
