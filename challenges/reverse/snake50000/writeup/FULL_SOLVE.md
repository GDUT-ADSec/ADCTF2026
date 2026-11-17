# SNAKE-50000 wp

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
strings 是一个二进制文件提取工具，专门从可执行文件（exe、so、bin）里把可读的 ASCII / UTF-8 字符串抠出来。
在这里我们把不含关键字godot的字符串都过滤掉。
实测输出：

```
Godot Engine v4.5.1.stable.custom_build
```

通过输出我们可以知道Godot的引擎版本以及从`custom_build`中可以得知这是自编译模板，是用来加密pck的，所以方向就很明朗了，我们要从exe文件中找出key，再对其进行反编译就能拿到源码了，接下来的流程进一步确定了这个猜想。
（当然也可以在IDA中 'Shift+F12' 打开字符串窗口搜索获得这个信息。）

---

## 第 2 步：定位内嵌 PCK
由于Godot 导出游戏时，可以把 .pck（游戏资源包，脚本、场景、图片都在里面）直接拼在 exe 末尾，变成一个单文件程序。所以引擎启动时，我们不需要从头扫描找 PCK，靠文件最后 12 个字节快速定位(这12个字节的前8位告诉我们PCK整段有多长，叫做ds，后4个字节这则是PCK的魔数——固定字符串GDPC,相当于Godot PCK的胎记)

我们直接把exe丢到010 Editor这个应用里，按照刚才我们了解到的，直接拉到最底下，果然有GDPC这个字符串

# ---- PCK v3 头 ----
介绍：PCK v3 头 是PCK 资源包的 “说明书 / 目录首页”，引擎启动先读它，才知道这个包是什么版本、里面有多少文件、数据放在哪。
在阅读了PCK v3 头的介绍之后，我们能明白，要进一步解析exe，我们要去读一下PCK v3头（tips:PCK本体同样以GDPC开头，这就是PCK v3头的前4个字节，在PCK v3头的布局里，偏移量为0x14的字段为pack_flags，pack_flags是PCK包的全局开关标志，我们只需要看它的最低位就可以判断是否加密，最低位是 1 就是加密）
仔细一看最低位就是1，PCK被加密了！这证明了我们的猜想是正确的，因此GDRE Tools 直接反编译是行不通的，我们要想办法拿到key才能继续做下去。热知识:头部 pack_flags=1 的目录加密、单文件加密，底层都是这AES-256-CBC

---

## 第 3 步：挖出 key
1. 由于没什么思路，所以我们想一下，在做解密这件事的代码时，程序必须得处理“解密失败”的情况，失败时它会报错，而报错文案（Can't open encrypted pack directory）是写死在二进制里的字符串，因此我们直接`Shift+F12` 搜字符串 `Can't open encrypted pack directory.`（本附件位于 `.rdata:0x1446C93B0`）

2. 双击 → 在引用处按 `X`，看看是谁用了这个字符串，那个就是我们要找的函数（Ghidra: 右键 References）→ 跳进 `try_open_pack()` 

3. `F5` 看伪代码 → 找到 32 次逐字节拷贝循环（AES 256-CBC 模式，key必须 32 字节），我们锁定了源数组 `byte_1441F3220`（`.data:0x1441F3220`）

```asm
.data:00000001441F3220 db 0D9h, 0B0h, 73h, 8BFh, 0BAh, 4Ah, 2Ch, 0F4h, 0E3h, 0CAh, ...
```

dump 出 32 字节（**这是"存储 key"，直接拿去GDRE中并不会成功反编译！**）：

```
d9 b0 73 8f ba 4a 2c f4 e3 ca c4 02 98 5f 04 03 a8 49 91 49 4c 78 9b 42 4c 2e 76 ea 9a ea 69 66
```
这是ida里看到的key，但这其实并不是我们真正要的那个key，现在看到的key是由加密函数把原本的key加密生成的，因此我们要找到那条加密函数，把key还原回去

4. 拷贝循环后面紧跟把 key 传给 `open_and_parse(MODE_READ)` 的调用，跟进（`sub_14283B0B0`）→ `F5` → 函数开头就是**变换循环**（实测 IDA 输出节选）：
这个函数非常长，但是在长而复杂的代码中，“32 次迭代 + 逐字节操作”的循环极其显眼——32 = AES-256 key 长度，天然可疑。因此我们在 F5 之后根本不用逐行读，直接扫一眼找 i != 32 的循环就行，这是一个很实用的技巧，帮助我们快速定位关键代码，代码如下：

```c
for ( i = 0; i != 32; ++i ) {
    v20 = ((_BYTE)i + 31) & 0x1F;                  // (i+31) % 32
    v18 = *(_BYTE *)(v19 + v20);                   // key[(i+31)%32]
    *(_BYTE *)(v90[0] + i) = i + (v18 ^ 0xA5);     // real_key[i] = (k ^ 0xA5) + i
}
```

通过上面的这段代码我们能倒推出真正的key与刚才我们看到的key的关系 `real_key[i] = ((stored[(i+31)%32] ^ 0xA5) + i) & 0xFF`，写个代码来还原真正的key
 ```python
   # IDA dump 的存储key(假key) → 真key
   # 变换来自逆向 open_and_parse 的循环: real[i] = ((stored[(i+31)%32] ^ 0xA5) + i) & 0xFF

   stored = bytes.fromhex(
       "d9b0738fba4a2cf4e3cac402985f0403"
       "a84991494c789b424c2e76ea9aea6966"
   )  # ← IDA 里 .data:1441F3220 的 32 字节 (db 0D9h, 0B0h, ...)

   real = bytes(((stored[(i + 31) % 32] ^ 0xA5) + i) & 0xFF for i in range(32))

   print("假key(存储):", stored.hex())
   print("真key      :", real.hex())
   # 真key填进 GDRE 或解密脚本即可
 ```
这样我们就得到了真正的key：c37d17d92e24f590594f796cb34a08b0b61efe4700fef355ff02a5ee6b5c6deb



## 第 4 步：GDRE 一键恢复 + 反编译

打开 GDRE Tools → **Recover** → 选择 `snake50000.exe` → 密钥栏填入上一步算出的真 key → 开始恢复（输出目录自选，脚本反编译默认开启）。

恢复完成后，输出目录里就是完整工程，`scripts/flag_manager.gd`、`scripts/main.gd` 都已经是反编译好的源码。

---

## 第 5 步：读源码，挖出铸造算法

打开恢复出来的 `scripts/flag_manager.gd`，

```gdscript
const ALPHABET := "5n4k3G0dTc7f9"          # 13 字符字母表
const FLAG_LEN := 24
const DECOY := "flag{Y0u_W1sh_It_W4s_Th1s_E4sy}"   # 这是我给你们挖的坑，如果你们直接教这个flag，那就被我骗了，哈哈哈

func _key() -> String:
	return "sn4k3" + "-50000" + "-g0d0t" + "-2026"   # 这里可以看出KEY 四分片拼接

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
	return h   #2166136261 + 16777619` 是 FNV-1a 32bit 的活招牌(tips:FNV-1a 32bit：一种 非加密哈希算法（Fowler–Noll–Vo，简称 FNV），输出固定 32 位（4 字节，0~4294967295）的哈希值，属于 FNV-1 的改良版本)

func _xs(s: int) -> int:
	s = (s ^ ((s << 13) & 0xFFFFFFFF)) & 0xFFFFFFFF
	s = s ^ (s >> 17)
	s = (s ^ ((s << 5) & 0xFFFFFFFF)) & 0xFFFFFFFF
	return s  #这段移位`13/17/5`其实是xorshift32 标准参数，对这个感兴趣的可以看一下George Marsaglia 2003 年的论文《Xorshift RNGs》
```
现在让我们来梳理一下这个函数，首先有一个误导你们的假flag，然后呢，当我们到达50000分时，key会通过FNV-1a 32bit算法得到一个32位的整数s，s再经过xorshift32的加密得到了我们的flag，在理解了这一系列逻辑之后，我们就可以开始最后一步：写脚本解flag了

## 第 6 步：离线复现 flag

脚本如下：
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
做到这一步，你就成功完成这道题了，恭喜你！！！


