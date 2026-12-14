import struct

import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_64, CS_GRP_JUMP
from capstone.x86 import (
    X86_OP_IMM, X86_OP_MEM, X86_REG_RIP,
    X86_INS_CALL, X86_INS_RET, X86_INS_JMP,
)
from unicorn import Uc, UC_ARCH_X86, UC_MODE_64, UC_PROT_ALL, UC_HOOK_CODE
from unicorn.x86_const import (
    UC_X86_REG_RCX, UC_X86_REG_RDX, UC_X86_REG_RSP,
    UC_X86_REG_RAX, UC_X86_REG_RIP,
)

FLAG_LEN     = 89
ROUNDS       = 8
KS_PER_ROUND = 12
INIT_change_when_encry = 0x5A
round        = [56, 57, 58, 59, 60, 61, 62, 63]
GOLD         = 0x9E3779B97F4A7C15
M64          = (1 << 64) - 1

STACK = 0x30000000
STKSZ = 0x40000
SENT  = 0x40000000

pe   = pefile.PE("challenge.exe", fast_load=True)
BASE = pe.OPTIONAL_HEADER.ImageBase
IMG  = pe.get_memory_mapped_image()

sec = {s.Name.rstrip(b"\x00").decode(errors="replace"):
       (BASE + s.VirtualAddress, max(s.Misc_VirtualSize, s.SizeOfRawData))
       for s in pe.sections}

md = Cs(CS_ARCH_X86, CS_MODE_64)
md.detail = True

tva, tsz = sec[".text"]
insns = list(md.disasm(IMG[tva - BASE: tva - BASE + tsz], tva))
insn_at = {i.address: i for i in insns}


def rips(insn):
    for op in insn.operands:
        if op.type == X86_OP_MEM and op.mem.base == X86_REG_RIP:
            yield insn.address + insn.size + op.mem.disp


def fstart(a):
    k = next(k for k, x in enumerate(insns) if x.address == a)
    while k > 0 and insns[k - 1].id != X86_INS_RET:
        k -= 1
    while k < len(insns) and (insns[k].mnemonic.startswith("nop")
                              or insns[k].mnemonic.startswith("int3")
                              or insns[k].mnemonic.startswith("xchg")):
        k += 1
    return insns[k].address


rva, rsz = sec[".rdata"]
rdata = IMG[rva - BASE: rva - BASE + rsz]
sbox = next(rva + o for o in range(len(rdata) - 256)
            if sorted(rdata[o:o + 256]) == list(range(256)))

encry2 = {fstart(i.address) for i in insns
          if any(sbox <= t < sbox + 256 for t in rips(i))}
encry2 = next(iter(encry2))

encry = {fstart(k.address) for k in insns
         if k.id == X86_INS_CALL and k.operands
         and k.operands[0].type == X86_OP_IMM
         and k.operands[0].imm == encry2}
encry = next(iter(encry))

body = set()
work = [encry]
while work:
    a = work.pop()
    while a not in body:
        insn = insn_at.get(a)
        if insn is None:
            break
        body.add(a)
        if insn.id == X86_INS_RET:
            break
        if insn.group(CS_GRP_JUMP) and insn.operands \
                and insn.operands[0].type == X86_OP_IMM:
            work.append(insn.operands[0].imm)
            if insn.id == X86_INS_JMP:
                break
        a += insn.size

end = max(body) + insn_at[max(body)].size

self_calls = {a: insn_at[a].size for a in body
              if insn_at[a].id == X86_INS_CALL and insn_at[a].operands
              and insn_at[a].operands[0].type == X86_OP_IMM
              and insn_at[a].operands[0].imm == encry}

rets = {a for a in body if insn_at[a].id == X86_INS_RET}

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


def on_code(uc, addr, size, _):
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
        return

    if addr in rets:
        n, change_when_encry, ptr = LOG.pop()
        CACHE[(n, change_when_encry)] = (uc.reg_read(UC_X86_REG_RAX),
                                         uc.mem_read(ptr, 1)[0])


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


change_when_encry = INIT_change_when_encry
ks = bytearray()

for r in range(ROUNDS):
    v, change_when_encry = run(round[r], change_when_encry)
    for j in range(KS_PER_ROUND):
        idx = r * KS_PER_ROUND + j
        m = v ^ ((change_when_encry << 56) & M64) ^ (((idx + 1) * GOLD) & M64)
        m ^= m >> 33
        m = (m * 0xFF51AFD7ED558CCD) & M64
        m ^= m >> 33
        ks.append((m >> 24) & 0xFF)

for o in range(len(rdata) - FLAG_LEN):
    cand = bytes(a ^ b for a, b in zip(rdata[o:o + FLAG_LEN], ks[:FLAG_LEN]))
    if cand.startswith(b"flag{") and cand.endswith(b"}"):
        print(cand.decode())
        break
