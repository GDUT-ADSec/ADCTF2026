# Snake50000 Writeup

一道 Godot 引擎逆向题。贪吃蛇吃满 50000 分才能拿 flag，老实玩是不现实的，所以我们的目标是从 exe 里把游戏“源码”挖出来。

## 前置知识：几个 Godot 内部概念

解题之前，先介绍：

1. **PCK 资源包**：在 Godot 导出游戏时，脚本、场景、图片等所有资源都打包进一个叫做 `.pck` 文件；当我们选择内嵌导出时，PCK 会直接拼接在 exe 末尾变成单文件程序。引擎靠**文件最后 12 个字节**定位它：前 8 字节是 PCK 总长度，后 4 字节是魔数 `GDPC`——相当于 Godot PCK 的胎记。
2. **PCK v3 头**：也就是 PCK 开头的“目录页”，引擎启动只有先读它，才知道包的版本、文件数量、每个文件放在哪。其中偏移 `0x14` 处的 `pack_flags` 是全局开关，当我们看到最低位 `PACK_DIR_ENCRYPTED` 为 1 时表示目录被加密（目录和文件的底层加密都是 AES-256）。
3. **script_encryption_key**：Godot 官方发布的导出模板**不含**加密密钥。要做加密导出，必须自己编译模板，并在编译时通过环境变量 `SCRIPT_AES256_ENCRYPTION_KEY` 注入 32 字节密钥。它会生成 `script_encryption_key.gen.cpp` 里的 `uint8_t script_encryption_key[32]` 数组，链接进 exe 的 `.data` 段。
4. **GDRE Tools（gdsdecomp）**：这是我们做 Godot 逆向的标准工具，能解包 PCK、把编译后的 GDScript 字节码（`.gdc`）反编译回源码，Recover 功能可以一键恢复整个工程。

带着这四点往下看。

## 解题思路

### 一、识别是 Godot 游戏

当我们拿到一个陌生 exe，第一步是搞清楚它是用什么引擎/框架做的——这决定了后面用什么工具、找什么特征。最廉价的探测手段就是提字符串：先把它拖进 IDA 里看看，Shift+F12 打开 Strings 窗口，简单翻一下，发现有很多带 Godot 的字符串，那我们就不难推出，真就是一道 Godot 逆向题，那我们就直接 Ctrl+F 过滤，找出 Godot 精确定位版本。

下面就是 Godot 的版本，可以对照一下找的对不对。

```text
Godot Engine v4.5.1.stable.custom_build
```

这一行给我们提供了两个关键信息：

- **Godot 4.5.1**：当我们确定了引擎和版本，就可以直接去翻 [Godot 的开源代码](https://github.com/godotengine/godot)（本题对应 [4.5.1-stable 标签](https://github.com/godotengine/godot/tree/4.5.1-stable)）对照分析；
- **custom_build**：但这不是官方模板，是出题人自己编译的。结合前置知识第 3 点——官方模板不含密钥，自编译模板往往就是为了做加密导出——所以我们怀疑 PCK 被加密了。

验证一下：把 exe 丢进 010 Editor 拉到末尾，最后 4 个字节果然是 `GDPC`，说明 PCK 内嵌在 exe 尾部。再按前置知识第 2 点解析 PCK v3 头：

| 偏移 | 字段 | 实测值 | 含义 |
| --- | --- | --- | --- |
| +0x00 | magic | `GDPC` | PCK 魔数 |
| +0x04 | version | 3 | 头版本 |
| +0x14 | pack_flags | 0x3 | bit0 = 1：**目录加密** |

`pack_flags` 最低位是 1，坐实了我们的猜想：PCK 目录被 AES 加密，拿不到密钥的话任何工具都解不开。

### 二、GDRE 工具的介绍与解密失败分析

先直接把文件丢进 GDRE 里试试：打开 GDRE Tools → **Recover** → 选择 `snake50000.exe`。

结果弹窗报错 `Incorrect encryption key`，恢复失败：

![GDRE 报错弹窗：Incorrect encryption key](images/gdre-incorrect-key.png)

通过分析这个失败我们能得到很多信息：

- 首先 GDRE 对加密 PCK 的处理逻辑是：无密钥就报错，有正确密钥才解密。现在报错，说明它读到了加密标志却等不到密钥，这恰恰说明了找到密钥是我们的目标；
- 结合前置知识第 3 点，密钥在出题人编译模板时就被链接进了 exe；
- 所以下一步目标非常明确：**从这个 exe 里，把 key 挖出来，交给 GDRE**。

问题在于：在 IDA 里，我们看到的是一个无符号巨型二进制，函数名全是 `sub_XXXXX`，那我们该从哪开始找？

### 三、加密处定位

这里有一个通用技巧：**解密相关的代码必然要处理“解密失败”的情况，失败就会报错，而报错文案是写死在二进制里的字符串——用报错字符串当锚点，就能定位到关键函数。**

而且 Godot 是开源引擎，报错文案可以先在源码里找到。让我们翻一下 `core/io/file_access_pack.cpp` 的 [`try_open_pack()`](https://github.com/godotengine/godot/blob/4.5/core/io/file_access_pack.cpp#L189)，正好能看到 PCK 目录解密的完整路径：

```cpp
// godot/core/io/file_access_pack.cpp（节选，有删减）
if (pck_flags & PACK_DIR_ENCRYPTED) {
    // Decrypt directory
    Vector<uint8_t> script_key;
    script_key.resize(32);
    for (int i = 0; i < 32; i++) {
        script_key.write[i] = script_encryption_key[i];   // ← 编译期注入的密钥数组
    }
    Ref<FileAccessEncrypted> fae;
    fae.instantiate();
    err = fae->open_and_parse(f, script_key, FileAccessEncrypted::MODE_READ_AES256, false);
    if (err != OK) {
        ERR_FAIL_V_MSG(false, "Can't open encrypted pack directory.");   // ← 这就是我们待会找出 flag 的最大线索
    }
    f = fae;
}
```

这段源码帮我们指明了解密路线，key 就是全局数组 `script_encryption_key[32]`，解密入口是 `open_and_parse()`，失败时报 `Can't open encrypted pack directory.`。

回 IDA 复刻这条路：

1. `Shift+F12` 搜字符串 `Can't open encrypted pack directory.`（本附件位于 `.rdata:0x1446C93B0`）；
2. 双击过去，在引用处按 `X` 查交叉引用看看是谁用了它，跳进引用它的函数——正是 `try_open_pack()`；
3. `F5` 看伪代码，对照上面的源码和 AES-256 的加密特征，很快能找到 **32 次迭代的逐字节拷贝循环**这段描述，它的源数组就是 `script_encryption_key`，位于 `.data:0x1441F3220`：

    ```asm
    .data:00000001441F3220 db 0D9h, 0B0h, 73h, 8Fh, 0BAh, 4Ah, 2Ch, 0F4h, 0E3h, 0CAh, ...
    ```

dump 出这 32 字节：

```text
d9 b0 73 8f ba 4a 2c f4 e3 ca c4 02 98 5f 04 03
a8 49 91 49 4c 78 9b 42 4c 2e 76 ea 9a ea 69 66
```

### 四、魔改分析

把这个数组当密钥填进 GDRE 再 Recover——还是 `Incorrect encryption key`。

说明 exe 里躺着的**不是最终密钥**，它在使用前还过了一道变换。回到上一节的调用链：`try_open_pack()` 把密钥 Vector 传给了 `open_and_parse()`（IDA 里就是拷贝循环后面紧跟的调用，本附件为 `sub_14283B0B0`），跟进后 `F5`。

这个函数非常长，但我们并不用逐行读：**32 次迭代 + 逐字节操作**的循环在伪代码里极其显眼——32 正是 AES-256 的密钥长度，十分可疑，因此我们只要抓住这一点就能找出关键的那段代码：

```c
// IDA F5 实测节选（sub_14283B0B0，即 open_and_parse）
for ( i = 0; i != 32; ++i ) {
    v20 = ((_BYTE)i + 31) & 0x1F;                  // (i+31) % 32
    v18 = *(_BYTE *)(v19 + v20);                   // stored[(i+31)%32]
    *(_BYTE *)(v90[0] + i) = i + (v18 ^ 0xA5);     // real_key[i] = (stored[...] ^ 0xA5) + i
}
```

对照开源版 `FileAccessEncrypted::open_and_parse()`（`core/io/file_access_encrypted.cpp`）：拿到 key 后直接做 MD5/AES，没有任何这样的预处理——**这就是魔改点**。变换关系一目了然：

```text
real_key[i] = ((stored[(i + 31) % 32] ^ 0xA5) + i) & 0xFF
```

接下来让我们写几行代码来还原出真正的密钥：

```python
stored = bytes.fromhex(
    "d9b0738fba4a2cf4e3cac402985f0403"
    "a84991494c789b424c2e76ea9aea6966"
)  # IDA 里 .data:0x1441F3220 的 32 字节

real = bytes(((stored[(i + 31) % 32] ^ 0xA5) + i) & 0xFF for i in range(32))
print(real.hex())
```

得到真正的密钥：

```text
c37d17d92e24f590594f796cb34a08b0b61efe4700fef355ff02a5ee6b5c6deb
```

### 五、算法逆向

拿着真密钥，让我们回到 GDRE Tools，点击 **Recover**，选择 exe，填入我们刚刚得到的真 key，就能成功恢复出完整工程：

![GDRE 使用真密钥成功恢复出完整工程](images/gdre-project-recovery.png)

恢复出来的 `scripts/flag_manager.gd` 就是已经反编译好的源码，让我们来看一下，我有给代码做注释的习惯，这是我对这段源码里的注释（当然给你们的题里肯定没有，哈哈哈）：

```gdscript
const ALPHABET := "5n4k3G0dTc7f9"          # 13 字符字母表
const FLAG_LEN := 24
const DECOY := "flag{Y0u_W1sh_It_W4s_Th1s_E4sy}"   # 诱饵，直接搜到它的话别急着交

func _key() -> String:
    return "sn4k3" + "-50000" + "-g0d0t" + "-2026"   # KEY 四分片拼接

func _mint() -> String:            # 到达 50000 分时现场铸造 flag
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

接下来我们看一下代码中关键的两个算法，也看一下我是怎么通过代码里的小细节推断出来的：

- `_fnv1a`：`2166136261`（0x811C9DC5）+ `16777619`（0x01000193）这是 **FNV-1a 32bit** 的活招牌，是一种输出固定 32 位的非加密哈希；
- `_xs`：移位 `13 / 17 / 5` 是 **xorshift32** 的标准参数，出自 George Marsaglia 2003 年的论文《Xorshift RNGs》。

在了解完算法之后，让我们来梳理一下逻辑：flag{Y0u_W1sh_It_W4s_Th1s_E4sy} 是我挖的一个坑，真正的 flag 在我们达到 50000 分后 KEY 经过拼接后再经过 FNV-1a 得到 32 位种子，再跑 24 轮 xorshift32，每轮结果对 13 取余，映射到 13 字符的字母表上。

在理解了加密函数的逻辑之后，我们就不用死磕游戏 50000 分了，直接写脚本就可以复现 flag 了：

```python
ALPHABET = "5n4k3G0dTc7f9"
KEY = "sn4k3" + "-50000" + "-g0d0t" + "-2026"

def fnv1a(t):
    h = 2166136261
    for b in t.encode(): h = ((h ^ b) * 16777619) & 0xFFFFFFFF
    return h

def xs(s):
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

```text
flag{f54cc4Tnkcf74dTdcT4974f9}
```
