# SNAKE-50000 完整解题实录（全代码版）

> 本文自包含：从拿到 exe 到算出 flag 的每一步，代码可直接按顺序复制执行。
> 拼接全部代码块 = 完整解题脚本（等价于仓内 `tools/solve.py` + `tools/compute_flag.py`）。
> 所有输出均为对最终版附件（SHA256 `acb7d2eb…94e1`）的**实测结果**。

这是一道godot逆向题，显然通过拿到50000分来取得flag非常困难，所以我们要对这个exe进行分析，看看能不能找到它的源码，从而算出flag
**环境**（Windows / Linux / macOS 通用）：

```bash
python -m pip install pycryptodome zstandard
```

---

## 第 1 步：识别引擎（strings）

```bash
strings -a snake50000.exe | grep -i godot
```

实测输出：

```
Godot Engine v4.5.1.stable.custom_build
```

通过输出我们可以知道Godot的引擎版本以及从`custom_build`中可以得知这是自编译模板，是用来加密pck的，所以方向就很明朗了，我们要从exe文件中找出key，在对其进行反编译就能拿到源码了，接下来的流程进一步确定了这个猜想。
（当然也可以在IDA中 Shift+F12` 打开字符串窗口搜索获得这个信息。）

---

## 第 2 步：定位内嵌 PCK，解析头部

```python
import struct

data = open('snake50000.exe', 'rb').read()
n = len(data)

# ---- 尾部 12 字节 = [pck_size(u64 LE)] + ["GDPC"] ----
tail = data[-12:]
pck_size, = struct.unpack('<Q', tail[:8])
assert tail[8:] == b'GDPC', '尾部无 GDPC 魔数'

pck_start = n - pck_size - 12
assert data[pck_start:pck_start+4] == b'GDPC'
print(f'文件 {n} B, PCK 起点 0x{pck_start:x}, 大小 {pck_size} B')

# ---- PCK v3 头 ----
h = data[pck_start:pck_start+40]
magic   = h[0:4]
ver, v_major, v_minor, v_patch, flags = struct.unpack('<5I', h[4:24])
file_base, dir_off = struct.unpack('<QQ', h[24:40])
print(f'magic={magic} version={ver} engine={v_major}.{v_minor}.{v_patch}')
print(f'flags={flags} = 0b{flags:08b}  -> bit0(目录加密)={flags&1}, bit1={flags>>1&1}')
```

实测输出：

```
文件 84245144 B, PCK 起点 0x5054400, 大小 13964 B
magic=b'GDPC' version=3 engine=4.5.1
flags=3 = 0b00000011  -> bit0(目录加密)=1, bit1=1
```

这证明了我们的猜想是正确的：目录被整体加密，没有 key 密码学上寸步难行（GDRE 不填 key 或 key 不对时同样打不开），我们要想办法拿到真 key 才能继续做下去。

---

## 第 3 步：挖出 key（两条路，二选一）

### 3a. 静态路线（IDA / Ghidra）

1. 
由于没什么思路，所以我们想一下，在做解密这件事的代码，必须处理“解密失败”的情况，失败时它会报错，而报错文案是写死在二进制里的字符串，因此我们直接`Shift+F12` 搜字符串 `Can't open encrypted pack directory.`（本附件位于 `.rdata:0x1446C93B0`）
2. 双击 → 在引用处按 `X`，看看是谁用了这个字符串，那个就是我们要找的函数（Ghidra: 右键 References）→ 跳进 `try_open_pack()` 
3. `F5` 看伪代码 → 找到 32 次逐字节拷贝循环，源数组 `byte_1441F3220`（`.data:0x1441F3220`）

```asm
.data:00000001441F3220 db 0D9h, 0B0h, 73h, 8BFh, 0BAh, 4Ah, 2Ch, 0F4h, 0E3h, 0CAh, ...
```

dump 出 32 字节（**这是"存储 key"，直接拿去解密会 MD5 失败！**）：

```
d9 b0 73 8f ba 4a 2c f4 e3 ca c4 02 98 5f 04 03 a8 49 91 49 4c 78 9b 42 4c 2e 76 ea 9a ea 69 66
```
这是ida里看到的key，但这其实并不是我们真正要的哪个key，现在看到的key是由加密函数把原本的key加密生成的，因此我们要找到那条加密函数，把key还原回去
4. 拷贝循环后面紧跟把 key 传给 `open_and_parse(MODE_READ)` 的调用，跟进（`sub_14283B0B0`）→ `F5` → 函数开头就是**变换循环**（实测 IDA 输出节选）：
通过函数头sub_142817BD0(&v89, *(_QWORD *)(a1 + 320), 256);不难看出这是一个很明显的AES-256，因此在长而复杂的代码中，我们只需要锁定

```c
for ( i = 0; i != 32; ++i ) {
    v20 = ((_BYTE)i + 31) & 0x1F;                  // (i+31) % 32
    v18 = *(_BYTE *)(v19 + v20);                   // key[(i+31)%32]
    *(_BYTE *)(v90[0] + i) = i + (v18 ^ 0xA5);     // real_key[i] = (k ^ 0xA5) + i
}
```

即 `real_key[i] = ((stored[(i+31)%32] ^ 0xA5) + i) & 0xFF`。


### 3b. 自动路线（预言机暴力扫描，无需反汇编）（来自agent的暴力解法）

原理：目录密文 blob 自带两层可验证性——明文首条目结构已知（`u32 路径长度` + `.` 开头路径）+ 头部自带明文 MD5。把 PE 数据段每个 32 字节窗口都当候选，**同时试「原值」和「T(原值)」**：

```python
import time, hashlib
from Crypto.Cipher import AES

def T(k: bytes) -> bytes:
    """模板内 key 变换: real[i] = ((stored[(i+31)%32] ^ 0xA5) + i) & 0xFF"""
    return bytes((((k[(i + 31) % 32] ^ 0xA5) + i) & 0xFF) for i in range(32))

# 目录加密 blob 位于 pck_start + dir_off，先 4 字节明文 file_count，再接 blob
d = pck_start + dir_off + 4
md5d = data[d:d+16]
length, = struct.unpack_from('<Q', data, d+16)
iv = data[d+24:d+40]
ds = length + (16 - length % 16 if length % 16 else 0)
ct = data[d+40:d+40+ds]
block0 = ct[:16]

def pe_data_sections(buf):
    """产出 (段名, 文件偏移, 大小)：已初始化且非可丢弃的数据段"""
    pe, = struct.unpack_from('<I', buf, 0x3C)
    nsec, = struct.unpack_from('<H', buf, pe+6)
    opt, = struct.unpack_from('<H', buf, pe+20)
    for i in range(nsec):
        s = pe + 24 + opt + i*40
        name = buf[s:s+8].rstrip(b'\0').decode()
        rsz, ro = struct.unpack_from('<II', buf, s+16)
        chars, = struct.unpack_from('<I', buf, s+36)
        if chars & 0x40 and not chars & 0x02000000:
            yield name, ro, rsz

found = None
t0, tried = time.time(), 0
for name, ro, rsz in pe_data_sections(data):
    print(f'[*] 扫描段 {name} ({rsz} bytes)')
    for i in range(rsz - 32):
        w = data[ro+i:ro+i+32]
        for form, key in (('raw', w), ('T', T(w))):
            tried += 1
            pt0 = AES.new(key, AES.MODE_CFB, iv=iv, segment_size=128).decrypt(block0)
            slen, = struct.unpack_from('<I', pt0)
            if 4 <= slen <= 512 and pt0[4:5] == b'.':
                pt = AES.new(key, AES.MODE_CFB, iv=iv, segment_size=128).decrypt(ct)[:length]
                if hashlib.md5(pt).digest() == md5d:
                    print(f'[+] 命中 @ {name}+0x{i:x} ({form}形态): {key.hex()}'
                          f'  ({tried} 次尝试, {time.time()-t0:.1f}s)')
                    found = key
                    break
        if found: break
    if found: break
assert found, '未找到密钥'
key = found
```

实测输出：

```
[*] 扫描段 .data (723456 bytes)
[+] 命中 @ .data+0xb220 (T形态): c37d17d92e24f590594f796cb34a08b0b61efe4700fef355ff02a5ee6b5c6deb  (91202 次尝试, 0.6s)
```

> 两条路线殊途同归：静态 dump 的 `d9b0738f…6966` 过一遍 `T()` 正是扫描器命中的 `c37d17d9…cdeb`。

---

## 第 4 步：解密目录，解出全部文件

> **实战捷径**：第 3 步拿到真 key 后，可直接用 GDRE Tools（Recover + 填 key）一键恢复全部文件并反编译 `.gdc`，
> 跳过本步直接去第 5/6 步。本步是「不依赖 GUI 的原理版」，与第 3b 步预言机共用同一套 FAE 解密代码。

加密 blob 格式（FileAccessEncrypted，无 magic 变体）：
`md5(16) + plain_len(u64) + iv(16) + AES-256-CFB128 密文`

```python
import os

def fae_decrypt(blob: bytes, key: bytes) -> bytes:
    """md5(16) + len(u64) + iv(16) + AES-256-CFB128 密文 -> 明文(校验MD5)"""
    md5d = blob[0:16]
    length, = struct.unpack_from('<Q', blob, 16)
    iv = blob[24:40]
    ds = length + (16 - length % 16 if length % 16 else 0)
    pt = AES.new(key, AES.MODE_CFB, iv=iv, segment_size=128).decrypt(blob[40:40+ds])[:length]
    assert hashlib.md5(pt).digest() == md5d, 'MD5 mismatch - wrong key?'
    return pt

# ---- 目录 ----
count, = struct.unpack_from('<I', data, pck_start + dir_off)
pt = fae_decrypt(data[pck_start + dir_off + 4:], key)
print(f'[+] 目录解密成功（{count} 个文件, {len(pt)} 字节明文）')

# ---- 解析目录条目 ----
entries, pos = [], 0
while pos < len(pt):
    slen, = struct.unpack_from('<I', pt, pos)
    path = pt[pos+4:pos+4+slen].rstrip(b'\0').decode('utf-8', 'replace')
    pos += 4 + slen
    ofs, size = struct.unpack_from('<QQ', pt, pos); pos += 16
    md5 = pt[pos:pos+16]; pos += 16
    flg, = struct.unpack_from('<I', pt, pos); pos += 4
    entries.append((path, ofs, size, md5, flg))
assert len(entries) == count

# ---- 逐文件解出（条目 size 是明文长度；blob 实长 = 40 + ceil(size/16)*16）----
os.makedirs('solve_out', exist_ok=True)
for path, ofs, size, md5, flg in entries:
    start = pck_start + file_base + ofs
    if flg & 1:  # 文件本体也是加密 blob
        content = fae_decrypt(data[start:start + 40 + (size+15)//16*16], key)
    else:
        content = data[start:start+size]
    ok = hashlib.md5(content).digest() == md5
    outp = os.path.join('solve_out', path.replace('\\','/').lstrip('./'))
    os.makedirs(os.path.dirname(outp) or 'solve_out', exist_ok=True)
    open(outp, 'wb').write(content)
    print(f'    [{"ENC" if flg&1 else "PLA"}]{"OK " if ok else "BAD"} {path} ({len(content)} B)')
```

实测输出（节选）：

```
[+] 目录解密成功（12 个文件, 836 字节明文）
    [ENC]OK scripts/flag_manager.gdc (1590 B)
    [ENC]OK scripts/main.gdc (7318 B)
    ...共 12 个文件，MD5 全部通过
```

---

## 第 5 步：解压 .gdc，挖出常量池

`.gdc` = GDScript 编译 token 流：`"GDSC"` 魔数 + 版本等共 12 字节头 + **zstd 压缩流**：

```python
import zstandard, re

raw = open('solve_out/scripts/flag_manager.gdc', 'rb').read()
print('头部:', raw[:12].hex(' '))                      # 47 44 53 43 ... = "GDSC"
tokens = zstandard.ZstdDecompressor().stream_reader(raw[12:]).read()
print('解压后:', len(tokens), 'bytes')

# 字符串常量
for s in re.findall(rb'[\x20-\x7e]{4,}', tokens):
    t = s.decode()
    if re.search(r'flag|n4k3|50000|g0d0t|2026', t):
        print('  str:', repr(t))

# 数值常量（以二进制 int 形式躺在池子里）
import struct as st
for v, name in [(2166136261,'FNV offset basis'), (16777619,'FNV prime'),
                (24,'FLAG_LEN'), (13,'字母表长度')]:
    if st.pack('<I', v) in tokens:
        print(f'  int: {v}  <- {name}')
```

实测输出：

```
头部: 47 44 53 43 65 00 00 00 f0 12 00 00
解压后: 4848 bytes
  str: 'flag{Y0u_W1sh_It_W4s_Th1s_E4sy}'     ← 诱饵
  str: '5n4k3G0dTc7f9'                        ← 13字符字母表
  str: 'sn4k3'  str: '-50000'
  str: '-g0d0t' str: '-2026'                  ← KEY 的四个分片(拼接存储)
  str: 'flag{'  str: 'integrity check failed'
  int: 2166136261  <- FNV offset basis
  int: 16777619    <- FNV prime
  int: 24          <- FLAG_LEN
  int: 13          <- 字母表长度
```

`2166136261(0x811C9DC5) + 16777619(0x01000193)` 是 **FNV-1a 32bit** 的活招牌；配合移位 `13/17/5` 即 **xorshift32**。要完整源码可把 `.gdc` 丢给 GDRE Tools 反编译成 `.gd`。

---

## 第 6 步：离线复现 flag（不再碰游戏）

```python
ALPHABET = "5n4k3G0dTc7f9"
KEY = "sn4k3" + "-50000" + "-g0d0t" + "-2026"

def fnv1a(t: str) -> int:
    h = 2166136261
    for b in t.encode(): h = ((h ^ b) * 16777619) & 0xFFFFFFFF
    return h

def xs(s: int) -> int:
    s ^= (s << 13) & 0xFFFFFFFF; s &= 0xFFFFFFFF
    s ^= s >> 17
    s ^= (s << 5) & 0xFFFFFFFF;  s &= 0xFFFFFFFF
    return s

s, out = fnv1a(KEY), ""
for _ in range(24):
    s = xs(s); out += ALPHABET[s % 13]
print("flag{" + out + "}")
```

实测输出：

```
flag{f54cc4Tnkcf74dTdcT4974f9}
```


