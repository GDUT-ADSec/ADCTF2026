# SNAKE-50000 Writeup（官方参考解法）

> 官方题解，随题库存档；`src/` 为完整工程源码，`tools/` 含可复现的解题脚本。

## 0x00 题目信息

| 项 | 值 |
|---|---|
| 附件 | `snake50000.exe`（84,245,144 B）SHA256 `acb7d2ebaf2b34b46ce9f12ca012d5c42e95a992ac3d53d8dbf3600b2dad94e1` |
| 分类 | Reverse（Godot 引擎） |
| 题面 | 贪吃蛇吃满 50000 分（5000 颗食物）解锁 flag |
| 答案 | `flag{f54cc4Tnkcf74dTdcT4974f9}` |
| 预期难度 | 中上（需要逆向 Godot PCK 加密机制 + GDScript 字节码） |

四道关卡：**识别引擎 → 挖密钥并还原 key 变换 → 解密 PCK 反编译脚本 → 离线复现 flag 铸造算法**。

---

## 0x01 为什么不能硬玩 / 不能改分

**硬玩**：初始 6.7 格/秒，吃 50 颗后加速到满速 25 格/秒（`BASE_STEP 0.150s → MIN_STEP 0.040s`，每颗食物加速 0.0022s）。5000 颗食物即使机器人完美寻路也要按小时计，人类一条命通关概率为零。

**改内存分数**：`flag_manager.gd` 的反作弊——每次真实吃食物记录时间戳，`reveal()` 校验：

```gdscript
# 分数必须 == 吃食物次数 × 10（防只改分数）
if score != _food_times.size() * POINTS_PER_FOOD: return DECOY
# 时间跨度必须物理可达：相邻间隔 ≥ 30ms（防一帧批量刷时间戳）
if span < (_food_times.size() - 1) * MIN_FOOD_GAP_MS: return DECOY
```

不满足返回诱饵 `flag{Y0u_W1sh_It_W4s_Th1s_E4sy}`（交平台判错，且提示玩家"你想得太简单了"）。

> `strings snake50000.exe | grep flag{` 一无所获——flag 从不以任何形式存在于二进制中，是**到达终点时现场铸造**的。

---

## 0x02 第一关：识别引擎与加密形态

1. 拖进 IDA/Ghidra 或直接 `strings`：大量 `Godot Engine v4.5.1.stable.custom_build` 字符串 → Godot 4.5.1 导出游戏。
2. 查文件尾：最后 12 字节 = `pck_size(u64 LE) + "GDPC"` → **PCK 内嵌在 exe 尾部**（标准 Godot 自包含导出）。
3. 解析 PCK v3 头（`pck_start = 文件长 − 12 − pck_size`，小端）：

```
+0   u32  magic      = "GDPC" (0x43504447)
+4   u32  version    = 3
+8   u32×3 godot 版本 = 4.5.1
+20  u32  flags      = 0x3  → bit0 PACK_DIR_ENCRYPTED（目录加密!）
                        bit1 PACK_REL_FILEBASE
+24  u64  file_base  = 112（相对 pck_start）
+32  u64  dir_ofs    （相对 pck_start）
+40  64B  保留
```

`flags bit0 = 1` 说明目录结构被 AES 加密。用 gdsdecomp（GDRE Tools）直接打开 → 解析失败，确认是**自编模板 + 全加密导出**（官方模板不含密钥，出题人自己编译了带密钥的模板）。

---

## 0x03 第二关：挖出 32 字节数组 + 还原 key 变换（本题新增考点）

### 知识点

Godot 的 PCK 加密密钥在**模板编译期**通过环境变量 `SCRIPT_AES256_ENCRYPTION_KEY` 注入，生成 `script_encryption_key.gen.cpp` 里的 `uint8_t script_encryption_key[32]`，链接进模板 exe 的 `.data` 段。**所以 32 字节裸数组必然躺在 exe 里——但本题它不是最终密钥！**

### 陷阱：直接用挖到的数组解密 = 乱码

无论用哪种姿势挖到那 32 字节（`d9b0738f…6966`），直接喂给解密脚本 / GDRE 都会 MD5 校验失败。**模板被魔改：数组里的 key 在使用前还要过一道变换。**

### 方法 A：静态反编译（标准姿势，IDA / Ghidra 皆可）

1. 搜字符串 `Can't open encrypted pack directory.`（`file_access_pack.cpp` 的报错）
   —— **IDA**: `Shift+F12` 打开 Strings 窗口搜索；**Ghidra**: Search → For Strings
2. 双击定位后查交叉引用 → `try_open_pack()`
   —— **IDA**: 光标放到引用处按 `X`；**Ghidra**: 右键 References → Show References
3. `F5`（IDA）/ 反编译窗口—— 找到把 32 字节数组逐字节拷进 Vector 的循环（32 次迭代），其源操作数地址即 `script_encryption_key[32]` 在 `.data` 段的位置
4. 顺藤摸瓜：该 Vector 随后被传入 `FileAccessEncrypted::open_and_parse(MODE_READ)`，进入后**紧跟一段 32 次的循环：取 `key[(i+31)%32]`、异或 `0xA5`、加 `i`** ——这就是 key 变换，伪代码里形如：

```c
for (i = 0; i < 0x20; i++) {
    real_key[i] = (byte)((key[(i + 31) % 0x20] ^ 0xA5) + i);
}
```

实测 IDA F5 节选（sub_14283B0B0，即 open_and_parse，已验证）：

```c
for ( i = 0; i != 32; ++i ) {
    v20 = ((_BYTE)i + 31) & 0x1F;                    // (i+31) % 32
    v18 = *(_BYTE *)(v19 + v20);                     // key[(i+31)%32]
    *(_BYTE *)(v90[0] + i) = i + (v18 ^ 0xA5);       // real_key[i] = (k^0xA5)+i
}
```

5. 用变换后的 key 解密 → MD5 通过

> 提示：release 模板无符号，函数名显示为 `sub_XXXXX`，靠字符串 xref 导航即可；84MB 的 exe 自动分析需几分钟，属正常。

### 方法 B：MD5 预言机暴力扫描（自动化姿势，每个窗口同时试「原值」和「变换值」）

加密 blob 自带两层可验证性：**明文结构已知**（目录明文首条目 = `u32 路径长度` + `.` 开头的 ASCII 路径）+ **头部自带明文 MD5**。把 `.data` 段每个偏移的 32 字节窗口 w 都当候选，同时测 w 与 T(w)：

```python
def T(k):  # 模板内 key 变换
    return bytes((((k[(i + 31) % 32] ^ 0xA5) + i) & 0xFF) for i in range(32))

for i in range(len(data_section)):
    w = data_section[i:i+32]
    for key in (w, T(w)):                      # ← 魔改版必须两个都试
        pt0 = AES.new(key, AES.MODE_CFB, iv=iv, segment_size=128).decrypt(ct[:16])
        slen, = struct.unpack('<I', pt0)
        if 4 <= slen <= 512 and pt0[4:5] == b'.':
            ...全量解密 + MD5 终审 → 命中 real_key
```

实测：存储数组位于 `.data+0xb220`（`d9b0738f…`），命中形态为 `T(stored)`，91202 次尝试、**0.6 秒**。（完整实现见附录 `solve.py`，已内置变换。）

---

## 0x04 第三关：解密 PCK，还原全部资源

### FileAccessEncrypted blob 格式（无 magic 变体）

```
+0  16B  明文 MD5
+16  u64  明文长度 plain_len
+24 16B  IV
+40  ..   AES-256-CFB128 密文（长度 = ceil(plain_len/16)*16）
```

加密算法：mbedtls `aes_crypt_cfb128`，即标准 **AES-256-CFB/128bit**。PyCryptodome 对应 `AES.MODE_CFB, segment_size=128`。

### 两个格式陷阱（踩过才知道）

1. **目录区**：`pck_start+dir_ofs` 处先有 4 字节明文 `file_count`，**然后**才是加密 blob。目录明文是连续条目：`u32(路径长+padding) | 路径(含\0填充) | u64 ofs(相对file_base) | u64 size | 16B md5 | u32 flags(bit0=文件已加密)`。
2. 条目里的 **`size` 是明文长度**，不是磁盘 blob 长度（blob 实长 = `40 + ceil(size/16)*16`，按它去切片才能解出完整密文）。

### 结果

12 个文件全部解出（目录 md5 与文件 md5 双重校验通过）：

```
.godot/exported/133200997/export-...-main.scn   749 B   主场景（二进制资源）
.godot/imported/icon.svg-....ctex              1414 B
project.binary                                  422 B   = project.godot 二进制化
scripts/main.gdc                               7318 B   ★ 游戏逻辑（编译版）
scripts/flag_manager.gdc                       1590 B   ★ flag 铸造（编译版）
...（icon、remap、uid_cache 等共 12 个）
```

> 捷径：GDRE Tools（gdsdecomp）GUI 里 "Recover" 并填入密钥 hex 也能一键解包加密 PCK；本节脚本是不依赖第三方 GUI 的纯手工路线。
>
> **实测（2026-11 补充）**：GDRE v2.7.4（截稿最新版）直接打开加密 exe 时，即使填对密钥也报 `Incorrect encryption key`——它不支持 `encrypt_directory`（目录级加密），该报错信息有误导性。可靠姿势是先用 `tools/repack_plain.py` 把解密后的资源重打包成无加密 PCK，再交给 GDRE：
> ```
> python tools/repack_plain.py snake50000.exe c37d17d9...eb rebuilt_plain.pck
> GDRE → Recover → 选 rebuilt_plain.pck   ← 无需密钥，实测正常恢复出全部源码
> ```

---

## 0x05 第四关（上）：从 .gdc 挖出铸造算法

`.gdc` 是 GDScript 二进制 token 格式：`"GDSC"` + `u32 版本` + **zstd 压缩流**。

```python
import zstandard
tokens = zstandard.ZstdDecompressor().stream_reader(open('flag_manager.gdc','rb').read()[12:]).read()
```

解压后字符串常量池明文可读（`strings` 即可）：

```
flag{Y0u_W1sh_It_W4s_Th1s_E4sy}     ← 诱饵
5n4k3G0dTc7f9                        ← 字母表(13字符)
sn4k3 / -50000 / -g0d0t / -2026  ← KEY 的四个分片(源码里拼接存储)
flag{ / integrity check failed ...
```

数值常量同样在池子里，直接暴露算法身份：

| 常量 | 含义 |
|---|---|
| `2166136261` (0x811C9DC5) + `16777619` (0x01000193) | **FNV-1a 32bit 指纹**（offset basis + prime） |
| 移位 `13 / 17 / 5` | **xorshift32** 标准参数 |
| `24` | flag 长度 FLAG_LEN |

想要完整源码，把解密后的 `.gdc` 丢给 **gdsdecomp/GDRE Tools** 反编译，得到原始 GDScript：

```gdscript
# flag_manager.gd（节选）
func _key() -> String:
    return "sn4k3" + "-50000" + "-g0d0t" + "-2026"   # 拼出 KEY

func _mint() -> String:            # 到达 50000 分时现场铸造
    var s := _fnv1a(_key())        # KEY --FNV-1a--> 32bit 种子
    var out := ""
    for _i in FLAG_LEN:            # 24 轮
        s = _xs(s)                 # xorshift32
        out += ALPHABET[s % ALPHABET.length()]   # 映射到 13 字符字母表
    return "flag{" + out + "}"
```

`main.gdc` 侧确认：`TARGET_SCORE = 50000`、胜利时 `flag_manager.reveal(_score)` 先过反作弊再 `_mint()`，且 flag 直接写进剪贴板。

---

## 0x06 第四关（下）：离线复现，拿到 flag

不需要再碰游戏——算法自包含，12 行 Python：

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

输出：

```
flag{f54cc4Tnkcf74dTdcT4974f9}
```

---

## 0x07 备选路线（也通，但更累）

| 路线 | 做法 | 评价 |
|---|---|---|
| 改 PCK 重打包 | 解密 → 改 `main.gd` 的 `TARGET_SCORE` → 重编译/重打包 → 重新加密目录和文件 → 嵌回 exe 尾部（修 pck_size） | 可行，但要复刻导出器全部格式细节；跑游戏吃 3 颗拿真 flag |
| 运行时 hook | x64dbg 断在 AES key expansion 或 dump `script_encryption_key` 内存；或 hook `reveal()` 返回值 | 只解决密钥，后半段一样要逆 |
| 游戏内 bot | 写 Godot 外挂自动寻路 5000 颗 | 理论可行，数小时级，还得绕反作弊的时间戳校验（真吃满则天然合法）——最"正义"但最慢 |

离线复算是设计上的**最短路径**：反作弊把"游戏内作弊"的成本抬得比"读懂算法"更高。

---

## 0x08 出题人后记：防线与攻破点复盘

设计的四道防线 vs 实际攻破情况：

| 防线 | 预期 | 实际 |
|---|---|---|
| 自编模板 + PCK 全加密（目录+所有文件 AES） | 挡 gdsdecomp 一键反编译 | ✅ 有效（GDRE v2.7.4 直接打开即失败） |
| **key 变换混淆（v2 新增）** | 挡「挖出 .data 数组直接解密」与已泄漏的旧密钥 | ✅ 有效——直接用存储数组 MD5 必败；需逆向模板还原 T。T 感知扫描仍可 0.6s 命中（writeup 如实披露） |
| flag 动态铸造，二进制零 flag 痕迹 | 挡 `strings` 搜 flag | ✅ 有效（加密层内确实搜不到） |
| KEY 分片存储 | 挡直接搜完整 KEY | ⚠️ 部分有效——zstd 常量池里四个分片裸奔，拼接顺序肉眼可猜 |
| 反作弊（分数-次数-时间戳三重校验） | 挡改内存/改存档 | ✅ 有效，成功把解法推向逆向路线 |
| 数值常量（FNV/xorshift 参数） | 算法指纹 | ❌ 失效——常量池明文，`0x811C9DC5+0x01000193` 是 FNV-1a 的活招牌 |

**若再加强（下个版本）**：
1. `_mint()` 改自定义字节码 VM 解释执行（常量池不再直出算法）
2. key 变换换成密钥白盒化/运行时合成（废掉 T 感知预言机扫描；当前线性变换可被自动枚举）
3. 把诱饵 flag 与真 flag 的铸造路径做成同构双分支，增加静态分析歧义

## 0x09 附录

### 环境要求

```
python -m pip install pycryptodome zstandard
```

### 完整解题脚本 solve.py（密钥扫描 + PCK 解密 + 落盘）

见 `tools/solve.py`，用法：

```
python solve.py snake50000.exe            # 自动扫密钥并解出全部文件到 solve_out/
python solve.py snake50000.exe --key c37d17d9...   # 已知密钥时跳过扫描
```

实测输出（86MB exe 全程 < 1 秒）：

```
[+] PCK: v3 godot 4.5.1 flags=0x3 @0x5054400 size=13964
[*] 扫描段 .data (723456 bytes) ...
[+] 密钥命中 @ .data+0xb220 (T形态): c37d17d9...eb  (91202 次尝试, 0.6s)
[+] 目录解密成功（12 个文件, 836 字节明文）
    [ENC]✓ scripts/flag_manager.gdc (1590 B)
    [ENC]✓ scripts/main.gdc (7318 B)
    ...
[+] 全部文件已解出 -> solve_out/
```

### flag 复算

见 0x06 代码，或仓内 `tools/compute_flag.py`（等价实现）。
