# SNAKE-50000 完整解题实录（全代码版）

> 本文自包含：从拿到 exe 到算出 flag 的每一步，代码可直接按顺序复制执行。
> 各步代码可直接执行得到 key 与 flag；完整自动解题脚本（含全文件解包）见仓内 `tools/solve.py`。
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

通过输出我们可以知道Godot的引擎版本以及从`custom_build`中可以得知这是自编译模板，是用来加密pck的，所以方向就很明朗了，我们要从exe文件中找出key，再对其进行反编译就能拿到源码了，接下来的流程进一步确定了这个猜想。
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

这证明了我们的猜想是正确的，因此GDRE Tools 直接反编译是行不通的，我们要想办法拿到key才能继续做下去。

---

## 第 3 步：挖出 key（两条路，二选一）

### 3a. 静态路线（IDA / Ghidra）

1. 由于没什么思路，所以我们想一下，在做解密这件事的代码，必须处理“解密失败”的情况，失败时它会报错，而报错文案是写死在二进制里的字符串，因此我们直接`Shift+F12` 搜字符串 `Can't open encrypted pack directory.`（本附件位于 `.rdata:0x1446C93B0`）
2. 双击 → 在引用处按 `X`，看看是谁用了这个字符串，那个就是我们要找的函数（Ghidra: 右键 References）→ 跳进 `try_open_pack()` 
3. `F5` 看伪代码 → 找到 32 次逐字节拷贝循环，源数组 `byte_1441F3220`（`.data:0x1441F3220`）

```asm
.data:00000001441F3220 db 0D9h, 0B0h, 73h, 8BFh, 0BAh, 4Ah, 2Ch, 0F4h, 0E3h, 0CAh, ...
```

dump 出 32 字节（**这是"存储 key"，直接拿去解密会 MD5 失败！**）：

```
d9 b0 73 8f ba 4a 2c f4 e3 ca c4 02 98 5f 04 03 a8 49 91 49 4c 78 9b 42 4c 2e 76 ea 9a ea 69 66
```
这是ida里看到的key，但这其实并不是我们真正要的那个key，现在看到的key是由加密函数把原本的key加密生成的，因此我们要找到那条加密函数，把key还原回去
4. 拷贝循环后面紧跟把 key 传给 `open_and_parse(MODE_READ)` 的调用，跟进（`sub_14283B0B0`）→ `F5` → 函数开头就是**变换循环**（实测 IDA 输出节选）：
函数内对 `sub_142817BD0(&v89, *(_QWORD *)(a1 + 320), 256);` 的调用（即 `set_encode_key(key, 256)`，参数 256 自报密钥位数）一眼可认出是 AES-256。因此在长而复杂的代码中，“32 次迭代 + 逐字节操作”的循环极其显眼——32 = AES-256 key 长度，天然可疑。因此我们在 F5 之后根本不用逐行读，直接扫一眼找 i != 32 的循环就行，这是一个很实用的技巧，帮助我们快速定位关键代码，代码如下：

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

这两条路线殊途同归：静态 dump 的 `d9b0738f…6966` 过一遍 `T()` 正是扫描器命中的 `c37d17d9…cdeb`，这就是我们要的那个真正的key。

---

## 第 4 步：GDRE 一键恢复 + 反编译

打开 GDRE Tools → **Recover** → 选择 `snake50000.exe` → 密钥栏填入上一步算出的真 key → 开始恢复（输出目录自选，脚本反编译默认开启）。

恢复完成后，输出目录里就是完整工程，`scripts/flag_manager.gd`、`scripts/main.gd` 都已经是反编译好的源码。

---

## 第 5 步：读源码，挖出铸造算法

打开恢复出来的 `scripts/flag_manager.gd`，关键部分一目了然：

```gdscript
const ALPHABET := "5n4k3G0dTc7f9"          # 13 字符字母表
const FLAG_LEN := 24
const DECOY := "flag{Y0u_W1sh_It_W4s_Th1s_E4sy}"   # 诱饵：反作弊不过关时给假货

func _key() -> String:
	return "sn4k3" + "-50000" + "-g0d0t" + "-2026"   # KEY 四分片拼接

func _mint() -> String:            # 到达 50000 分时现场铸造
	var s := _fnv1a(_key())        # KEY --FNV-1a--> 32bit 种子
	var out := ""
	for _i in FLAG_LEN:            # 24 轮
		s = _xs(s)                 # xorshift32
		out += ALPHABET[s % ALPHABET.length()]
	return "flag{" + out + "}"

func _fnv1a(text: String) -> int:
	var h := 2166136261            # FNV-1a offset basis
	for b in text.to_utf8_buffer():
		h = ((h ^ b) * 16777619) & 0xFFFFFFFF   # FNV-1a prime
	return h

func _xs(s: int) -> int:
	s = (s ^ ((s << 13) & 0xFFFFFFFF)) & 0xFFFFFFFF
	s = s ^ (s >> 17)
	s = (s ^ ((s << 5) & 0xFFFFFFFF)) & 0xFFFFFFFF
	return s
```

要抓的重点：

- **KEY**：`sn4k3-50000-g0d0t-2026`（分片拼接，源码里直接写着）
- **算法身份**：`2166136261 + 16777619` 是 FNV-1a 32bit 的活招牌；移位 `13/17/5` 是 xorshift32 标准参数
- **诱饵**：`flag{Y0u_W1sh_It_W4s_Th1s_E4sy}` 是假的，别交

> 附：若恢复产物只有 `.gdc`（没勾选脚本反编译），它是 `GDSC` 头 + zstd 压缩的 token 流，
> 手工解压同样能挖到这些常量（把路径换成你的 GDRE 输出目录）：
>
> ```python
> import zstandard, re
> raw = open(r'<GDRE输出目录>/scripts/flag_manager.gdc', 'rb').read()
> tokens = zstandard.ZstdDecompressor().stream_reader(raw[12:]).read()
> for s in re.findall(rb'[\x20-\x7e]{4,}', tokens):
>     print(s)
> ```

---

## 第 6 步：接下来写个脚本，离线复现 flag（不再碰游戏）

读懂 `_mint()` 后照抄逻辑，12 行复现：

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


