# dev1ceProblem #1 / #2 0ff1cial Writeup

> **题目**：`dev1ceProblem#1`（Normal）、`dev1ceProblem#2`（Master）
> **附件**：`dev1ceProblem.exe`（3,116,032 B）、`core.dat`（5,371 B），以及作为hint给出的`incident.log`（316 B）

> ### dev1ceProblem#1
>
> RKK 实验室的数个重要终端遭到了勒索病毒攻击，重要文件被加密。攻击者留下了一个可执行文件，似乎是一个游戏，并通过匿名邮件声称通关游戏可以得到解密密钥。应急响应团队已经隔离相关终端并提取出这个可执行文件，放置在隔离沙箱中。**为何不试试呢？**

> ### dev1ceProblem#2
>
> 很可惜，从游戏中得到的密钥并不能解密。攻击者的第二封匿名邮件（使用相同指纹）声称加密密钥分散在了程序的各个角落。我们必须重新考虑怎么找到真正的密钥。
>
> 邪恶rk: 或许，密钥被分成了不同方式存储的几部分。至于究竟是几个部分嘛......我猜一个数，比如，**3**？
>
> 提示：**附加认证数据（AAD）就是协议标识 `DEVICE/RESTORE/v1`** 

---

## 0x00 前期侦察

非hint附件如下：

```
dev1ceProblem.exe   3,116,032 B   SHA-256 f6247ef7e9f58857da4a9a400d450ff2ad4f88504a2a4615ac8df250c5f3abc9
core.dat                5,371 B   SHA-256 102052b4255303198c5a34a806f66a043bf8abef1c4d6e0f0e5365cf6c5d74d6
```



### Core.dat

先看 `core.dat` 的头：

```
00000000  43 4f 52 45 c7 eb 0d 2a ca 12 46 30 f1 f8 0d 45  |CORE........*..F0...E|
00000010  7b 8e 33 ...
```

前 4 字节是可读 ASCII `CORE` ，显然这个是自定义容器魔数

从偏移 4 开始 12 字节看起来是随机的，GCM 的 nonce 长度正是 12

尾部 16 字节同样随机，GCM tag 长度正是 16

世界上当然没有那么多巧合，对上了，都对上了

总长 5,371 = 4（magic）+ 12（nonce）+ 5,339（ct）+ 16（tag），三个数字全部落在 AES-GCM 的典型尺寸上
**推断结构：`CORE | nonce(12) | ciphertext | tag(16)`**



### exe 的骨架

![](images/DIE1.png)

```python
import pefile
pe = pefile.PE("dev1ceProblem.exe")
print(hex(pe.OPTIONAL_HEADER.ImageBase))              # 0x140000000
print(hex(pe.OPTIONAL_HEADER.AddressOfEntryPoint))    # 0x13e0
print(pe.OPTIONAL_HEADER.Subsystem)                   # 2 = GUI
print(len(pe.DIRECTORY_ENTRY_IMPORT))                 # 22
```

| 项       | 值                                                           |
| -------- | ------------------------------------------------------------ |
| 格式     | PE32+ (x86-64)                                               |
| 镜像基址 | `0x140000000`（`DYNAMIC_BASE`，每次运行随机化）              |
| 入口     | base + 0x13e0                                                |
| 子系统   | GUI（无控制台）                                              |
| 依赖     | 22 个 DLL，**全部是系统 DLL**：`kernel32` / `user32` / `gdi32` / `winmm` / `ole32` / `setupapi` / `api-ms-win-crt-*` … |
| 结论     | 没有 `SDL2.dll`、没有 `libstdc++-6.dll`，SDL2 是静态链接的   |



节表：

| 节 | 虚拟地址 | 虚拟大小 | 说明 |
| --- | --- | --- | --- |
| `.text` | `0x001000` | `0x1CA240` | 代码（含静态链接的 SDL2） |
| `.data` | `0x1CC000` | `0x018D00` | 已初始化数据 |
| `.rdata` | `0x1E5000` | `0x052E10` | 只读数据 |
| `.pdata` / `.xdata` | `0x238000` / `0x249000` | — | 异常表 |
| `.bss` | `0x258000` | `0x0031D0` | **未初始化数据** |
| `.idata` | `0x25C000` | — | 导入表 |
| `.rsrc` | `0x262000` | `0x09C390` | **资源目录** |
| `.reloc` | `0x2FF000` | — | 重定位 |

`.rsrc` 有 639 KB，而 exe 旁边没有任何素材目录，素材被打包进了 PE 资源

素材资源真的很重要，马上就知道了



### 导出内嵌素材

资源类型是 `RT_RCDATA`，一共 8 项，名字明文可见

```
STAR_PNG  BACKGROUND_PNG  RUBY_BAYONET_PNG  ETERNAL_AWP_PNG
BOOT_WAV  PICKUP_WAV      DEATH_WAV         FONT_PNG
```

**方法一：图形化** 

Resource Hacker（或 CFF Explorer / PE-bear）打开 exe →展开 `RCDATA` → 逐个 `Save Resource`

理论可行，懒得试了

**方法二：脚本**

```python
import pefile

NAME_MAP = {
    "STAR_PNG": "star.png", "BACKGROUND_PNG": "background.png",
    "RUBY_BAYONET_PNG": "ruby_bayonet.png", "ETERNAL_AWP_PNG": "eternal_awp.png",
    "BOOT_WAV": "boot.wav", "PICKUP_WAV": "pickup.wav",
    "DEATH_WAV": "death.wav", "FONT_PNG": "font.png",
}

pe = pefile.PE("dev1ceProblem.exe")
image = pe.get_memory_mapped_image()          # 用 RVA 直接索引
for type_entry in pe.DIRECTORY_ENTRY_RESOURCE.entries:
    if type_entry.id != pefile.RESOURCE_TYPE["RT_RCDATA"]:
        continue
    for name_entry in type_entry.directory.entries:
        name = name_entry.name.string.decode()
        for lang in name_entry.directory.entries:
            d = lang.data.struct
            blob = image[d.OffsetToData : d.OffsetToData + d.Size]
            open(NAME_MAP.get(name, name + ".bin"), "wb").write(blob)
```

导出后的 8 个文件：

| 资源名 | 文件 | 大小 | 是什么 |
| --- | --- | --- | --- |
| `STAR_PNG` | `star.png` | 437 B | 64×64 RGBA，**游戏主角** |
| `BACKGROUND_PNG` | `background.png` | 2,021 B | 880×260 视差云层 |
| `RUBY_BAYONET_PNG` | `ruby_bayonet.png` | 1,924 B | 48×48，加分道具，~~检视中~~ |
| `ETERNAL_AWP_PNG` | `eternal_awp.png` | 1,879 B | 64×28，加分道具，~~nuke趣事~~ |
| `BOOT_WAV` | `boot.wav` | 564,524 B | 6.4 s，**背景音乐** |
| `PICKUP_WAV` | `pickup.wav` | 15,920 B | 0.18 s 拾取音 |
| `DEATH_WAV` | `death.wav` | 44,144 B | 0.5 s 结束音 |
| `FONT_PNG` | `font.png` | 7,146 B | 字模图集（与解题无关） |

> ~~啊↑devi啊↑是人类啊↓哦↑哦哦↓~~



------

### hint 1

`incident.log` 给了方向

```
[WARN] Recovery protocol interrupted.

[INFO] Visual subsystem: operational.
[INFO] Audio subsystem: operational.
[INFO] Game engine: operational.

[WARN] The displayed score is not the only counter.

[INFO] The image remembers.
[INFO] The sound repeats.
[INFO] The machine computes.

[ERROR] CORE DATA UNAVAILABLE.
```

> 它不写算法、不给密钥碎片，只把注意力引向 **图像 / 音频 / 程序逻辑** 三个方向——deepseek

上题3小时没有解的hint 1，没啥好说的



---

## 0x01 咱平时啊，在CTF咱们就把程序跑起来

双击即可运行，不需要任何外部文件。窗口 880×260

| 操作 | 键 |
| --- | --- |
| 跳跃 | `SPACE` / `↑`（`W` 也行） |
| 下蹲 | `↓`（`S` 也行） |
| 重开 | `R` |
| 退出 | `ESC` |

![初始界面](images/02-game-ready.png)

界面只有两处文字：右上角分数，和底部一行操作提示（首次按键后淡出）



### 状态机

```
READY ──SPACE──▶ RUNNING ──撞障碍──▶ GAMEOVER ──R 或 SPACE──▶ READY
                    │
               g_score >= 3000
                    ▼
                RECOVERY（目标）
```

`GAMEOVER` 后按空格是“重开并立刻起跑”，按 `R` 是“重开停在 READY”



---

## 0x02 Play Or Cheat

进入游戏，空格起跑，剩下就是发挥你以前在微机课上课摸鱼耍dino的精神，星星的对面，是flag啊......

原版Dino的话，Kawasakikidou以前在微机课的时候曾经跑过5623分，然后下课断电了，相信3000分对大家也不算太难

障碍永远跳得过去，所以 3000 分是耐心问题，不是操作问题

总体大概需要4~5分钟，取决你吃不吃的到道具

![跑起来](images/02-game-running.png)

路上会掉两个加分道具

| 道具 | 效果 |
| --- | --- |
| 红宝石刺刀 | +50，45° 斜放的绯红匕首 |
| 永恒 AWP | +100，并清屏 4 秒 |

![道具](images/06-items.png)

> ~~小巧思有没有懂的~~

跑到3000会有recovery弹窗

![恢复终端](images/01-recovery-real.png)

````
flag{alf7pv6evfvrj1sgyc63x2f2fv8j4c9f}
````



**手残党也可以试一试用CE改分数**

这题的分数写得非常坦诚

```c
volatile uint32_t g_score = 0;      // .bss，地址固定
```

四个特征让它必然被扫到

- 4 字节整数

- 全局变量，落在 `.bss`，不会因为堆操作搬家

- 每秒稳定 +10

- 没有编码、没有校验、没有反调试

~~讲真白送你得了~~

### 流程

1. 起跑，看到分数在动
2. CE `Open Process` 附加 `dev1ceProblem.exe`
3. `Value Type` 选 `4 Bytes`，`Scan Type` 用 `Exact Value`，输当前分数，`First Scan`
4. 跑几秒再扫新值，或者直接用 `Increased value`
5. 两三轮下来就剩个位数
6. 挑那个"每次都在动、增量对得上"的地址
7. 改成 一个任意大且不会溢出的整数，就可以得到flag



**dev1ceProblem #1**

````
flag{alf7pv6evfvrj1sgyc63x2f2fv8j4c9f}
````



---

## 0x03 再侦察

我们随便输入一串字符，比如刚刚的flag，按照 AES-GCM 来解，python的hashlib库非常方便：

```python
import hashlib
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

blob = open("core.dat", "rb").read()
key = hashlib.sha256(b"flag{alf7pv6evfvrj1sgyc63x2f2fv8j4c9f}").digest()
AESGCM(key).decrypt(blob[4:16], blob[16:], b"DEVICE/RESTORE/v1")   # README提到的AAD
```

输出：

```
cryptography.exceptions.InvalidTag
```

嘿嘿，接着看吧

题目中说，

> 邪恶rk: 或许，密钥被分成了不同方式存储的几部分。至于究竟是几个部分嘛......我猜一个数，比如，**3**？

那么大胆猜测，目标密钥使用的是3段不同的素材拼接而成



### 模板串

到这一步，我们只知道"密钥被拆成了几部分"，还不知道怎么拼回去

拼法一定写在程序里——不管它怎么藏，最后总得**构造出一个字符串**再拿去 hash

游戏里弹了 `DEVICE RECOVERY TERMINAL`、`TRIAL KEY`，那就在二进制里搜这些字

搜不到

从结果来看：

```
424a SCORE THH
42e8  TRIAL UA
42fd RECOVERYH
4391 TRIAL KEH
```

本来该是 `SCORE THRESHOLD REACHED`，被切成一段段 8 字节，中间还夹着指令字节

所以在 UI 文案上耗时间是白搭，在实际逆向的时候，我们可以据此意识到这些字符都是拼接而成的



换个角度：C 里最典型的字符串构造是 `snprintf`，而它的特征就是格式串里的 `%s`

> 恢复协议总得拼字符串——deepseek

那就搜带 `|` 分隔符的格式串：

```bash
strings -n 6 -t x dev1ceProblem.exe | grep '|%s'
```

两个参数：

- `-n 6`：只输出长度 ≥ 6 的串，滤掉噪声
- `-t x`：打印文件偏移

输出只有一条：

```
1e3760 DEVICE/RESTORE/v1|%s|%s|%s|1993-10
```

拆开看：

```
DEVICE/RESTORE/v1 | %s | %s | %s | 1993-10
   ↑ 固定前缀       ↑    ↑    ↑     ↑ 固定后缀
                  第1  第2  第3
```

`|` 是分隔符，前后的 `DEVICE/RESTORE/v1` 和 `1993-10` 是协议固定部分，拼的时候要原样带上

这个就是一会儿要用的**密钥拼接格式**



### **IDA**也可以看到（也是接下来手解的必要步骤）

将程序放进IDA，一路确认，`SHIFT` + `F12` 选出字符串，然后 `Ctrl` + `s` 来筛选，接着和上面一样筛选即可

![](images/IDA1.png)

也可以看到**aes-256-gcm**这一条信息，对应我们前面的推断



-------

### hint 1.5

`dev1ce_labels_hint.py`是一个IDA脚本，给数个函数标记了原始函数命名：

````python
FUNCS = [
    (0x1400016C0, "game_update",        "主循环每帧调用"),
    (0x140004BC0, "draw_recovery_card", "恢复终端的绘制"),
    (0x140002550, "build_material",     "构造恢复用的字符串"),
    (0x140002600, "restore_attempt",    "恢复尝试"),
    (0x1400026F0, "trial_key",          "试炼口令"),
]
DATA = [
    (0x140258040, "g_score",        "显示分数（4 字节）"),
    (0x140258060, "g_state",        "状态机"),
    (0x140258098, "g_pending_sfx",  "音效标记"),
    (0x1402580C0, "g_item_active",  "场上有无道具"),
]
````

用这个接下来手解会比较方便，会随着hint 1一起出现（但不给具体内容），问我我就给你~



------

选中这个字符串，`Ctrl` + `X` 溯源，落到 `0x140002550`（`build_material`）


````c
_QWORD *__fastcall build_material(_QWORD *a1, const char *a2, const char *a3)
{
  size_t v6; // rax
  void *Block; // [rsp+30h] [rbp-108h] BYREF
  __int64 v9; // [rsp+40h] [rbp-F8h] BYREF
  char Str[232]; // [rsp+50h] [rbp-E8h] BYREF

  sub_1400024C0(a1: &Block);
  sub_1401A86A0(a1: Str, a2: 192, a3: "DEVICE/RESTORE/v1|%s|%s|%s|1993-10", a2, a3, (const char *)Block);
  *a1 = a1 + 2;
  v6 = strlen(Str);
  sub_140002380(a1, a2: Str, a3: &Str[v6]);
  if ( Block != &v9 )
    j_j_free_0_1(Block);
  return a1;
}
````

等效源码：

```cpp
std::string logic = logic_hex();          // 程序自己算的 8 字节 -> 16 个 hex
char buf[192];
snprintf(buf, 192, "DEVICE/RESTORE/v1|%s|%s|%s|1993-10",
         a2, a3, logic.c_str());          // a2 / a3 是外面传进来的两串
return std::string(buf);
```

前两个 `%s` 是从外面传进来的，第三个是程序自己算的



`build_material` 只是个拼串工具，光看它只能知道“怎么拼”，要弄清楚“谁来拼、拼完干什么”，得往上找调用

在伪代码里点函数名 `build_material`，按 `X`（有些版本是 `Ctrl+X`）看引用

结果只有一条：`0x140002618`，落在 `sub_140002600+18` 里

`0x140002600`（`restore_attempt`）

````c
bool sub_140002600()
{
  _BYTE *v0; // rdx
  _BYTE *v1; // r8
  int v2; // ebx
  unsigned __int8 v3; // al
  void *Block[2]; // [rsp+20h] [rbp-A8h] BYREF
                  // std::string 的前两个字段：[0]=data 指针，[1]=长度
  __int64 v6; // [rsp+30h] [rbp-98h] BYREF
  __m128i v7[2]; // [rsp+40h] [rbp-88h] BYREF
  _BYTE v8[32]; // [rsp+60h] [rbp-68h] BYREF
  _BYTE v9[5]; // [rsp+80h] [rbp-48h] BYREF
  __m128i v10; // [rsp+85h] [rbp-43h]
  __m128i v11; // [rsp+95h] [rbp-33h]

  sub_140002550(a1: Block, a2: byte_1401E5125, a3: byte_1401E5125);   // build_material
  sub_1400055E0(a1: Block[0], a2: Block[1], a3: v7);
  qmemcpy(v9, "SEAL|", sizeof(v9));
  v10 = v7[0];
  v11 = v7[1];
  sub_1400055E0(a1: v9, a2: 37, a3: v8);
  v0 = &unk_1401CC000;
  v1 = v8;
  v2 = 0;
  do
  {
    v3 = *v1++ ^ *v0++;
    v2 |= v3;
  }
  while ( v0 != (_BYTE *)&unk_1401CC004 );
  if ( Block[0] != &v6 )
    j_j_free_0_1(Block: Block[0]);
  return v2 == 0;
}
````

**逐句看这段**

从它调用了什么入手

```c
sub_140002550(Block, byte_1401E5125, byte_1401E5125);
```

`Block` 是返回值落点（`std::string` 走 sret），两个参数都指向 `byte_1401E5125`，双击过去是一个空字符串

所以这一段自己拼出来的是：

```
DEVICE/RESTORE/v1|||(s3-string)|1993-10
```

三个 `%s` 位只有第三个有内容，前两个空着

```c
sub_1400055E0(a1: Block[0], a2: Block[1], a3: v7);
```

`Block[0]` / `Block[1]` 是 `std::string` 的头两个字段（data 指针、长度），也就是这串材料本身

点进 `sub_1400055E0`：64 个 `K` 常量、8 个初始状态魔数，明显采用了SHA-256

于是 `SHA-256(我们通过拼接得到的材料)` 就是密钥



第二次SHA-256：

```c
qmemcpy(v9, "SEAL|", sizeof(v9));
v10 = v7[0];   v11 = v7[1];
sub_1400055E0(a1: v9, a2: 37, a3: v8);
```

`v9` 只有 5 字节，装 `"SEAL|"`；`v10` / `v11` 紧接着它（+5、+21）放刚才那 32 字节

5 + 32 = 37，和传进去的长度对上，也就是说第二次算的是 `SHA-256("SEAL|" + key)`，用的是 key 的**原始 32 字节**，不是 hex 字符串

最后

```c
v0 = &unk_1401CC000;  v1 = v8;  v2 = 0;
do { v3 = *v1++ ^ *v0++; v2 |= v3; }
while ( v0 != (_BYTE *)&unk_1401CC004 );
return v2 == 0;
```

把第二次结果的头 4 字节和常量逐字节异或、再 OR 起来，全 0 才 return 真

```
1401cc000:  e4 4e 4f 7b
```

此时我们可以确定：

- 材料模板：`DEVICE/RESTORE/v1|<1>|<2>|<3>|1993-10`，每格 16 个 hex 字符
- 密钥算法：`key = SHA-256(material)`，输入是这整条**ASCII 字符串**，不是把 hex 解成 24 字节再拼
- 拼对的话，`SHA-256("SEAL|" + key)` 的前 4 字节会等于 `e4 4e 4f 7b`

还没确定的是这三个片段的具体的**值**，程序只给出了第三个

这时候，我们就可以考虑从其他地方找了，比如，隐写？

无论如何，我们可以先从最简单的入手



------

## 0x04 通道一：程序逻辑

**目标**：把第三个片段算出来

`build_material` 第一句就是 `sub_1400024C0(&Block)`，点开

````c++
_QWORD *__fastcall sub_1400024C0(_QWORD *a1)
{
  _BYTE *v1; // rsi
  char *v3; // rbx
  int v4; // r9d
  char *v5; // rcx
  size_t v6; // rax
  _BYTE v8[8]; // [rsp+28h] [rbp-50h] BYREF
  char Str[16]; // [rsp+30h] [rbp-48h] BYREF
  char v10; // [rsp+40h] [rbp-38h] BYREF

  v1 = v8;
  v3 = Str;
  sub_140002470(a1: (__int64)v8);
  do
  {
    v4 = (unsigned __int8)*v1;
    v5 = v3;
    v3 += 2;
    ++v1;
    sub_1401A86A0(a1: v5, a2: 3, a3: "%02x", v4);
  }
  while ( v3 != &v10 );
  v10 = 0;
  *a1 = a1 + 2;
  v6 = strlen(Str);
  sub_140002380(a1, a2: Str, a3: &Str[v6]);
  return a1;
}
````

可以做出这样的解读：

- 8字节的 `v8` 是一个缓冲区，用来放置 `sub_140002470` 产生的数据
- `do......while` 循环把 `v8` 的 8 个字节逐个格式化成两位十六进制，放入 `Str` 里
- 最后调用 `sub_140002380` 把 `Str` 写入 `a1` 并返回

那么看 `0x140002470`：

```c
__int64 __fastcall sub_140002470(__int64 a1)
{
  __int64 v1; // r8
  __int64 result; // rax
  unsigned int v3; // eax

  v1 = 0;
  LODWORD(result) = 464367618;
  do
  {
    v3 = -2048144789 * (((dword_1401E51A0[v1] ^ (unsigned int)result) >> 13) ^ dword_1401E51A0[v1] ^ result);
    result = ((-1028477387 * (HIWORD(v3) ^ v3)) >> 16) ^ (-1028477387 * (HIWORD(v3) ^ v3));
    *(_BYTE *)(a1 + v1++) = BYTE2(result);
  }
  while ( v1 != 8 );
  return result;
}
```

`BYTE2(x)` 是 IDA 的内建宏，等于 `(x >> 16) & 0xFF`；`HIWORD(x)` 是取高 16 位

> 这个我也是第一次知道—— Kawasakikidou

常量还是比较好分辨：

 ````c
 464367618      = 0x1BADB002   // 初始状态
 -2048144789    = 0x85EBCA6B   // MurmurHash3 fmix32 常用常量
 -1028477387    = 0xC2B2AE35   // MurmurHash3 fmix32 常用常量
 ````

循环体：

````c
x = dword_1401E51A0[i] ^ state;

x ^= x >> 13;
x *= 0x85EBCA6B;

x ^= x >> 16;
x *= 0xC2B2AE35;
x ^= x >> 16;

state = x;
a1[i] = (x >> 16) & 0xFF;   // 取第 3 个字节
````

主要是在做

1. 取全局表第 `i` 个 DWORD，与当前状态异或
2. 做多轮移位、异或、乘法混合
3. 把混合结果的 **bit 16~23** 作为输出字节写到 `a1[i]`
4. 混合结果继续作为下一轮的状态

一共进行8轮

所以它的作用是用全局数组 `dword_1401E51A0[0..7]` 和一个初始种子 `0x1BADB002`，做 8 轮 32 位哈希/混合运算，每轮输出 1 个字节到 `a1`，最终生成 8 字节的确定性哈希字节串，并返回最后的 32 位混合状态

我们直接点开 `dword_1401E51A0` 

```
0x9E3779B9
0x85EBCA6B
0xC2B2AE35
0x27D4EB2F
0x165667B1
0x7FEB352D
0x846CA68B
0x2F356EE3
```

没有过多刁难大家

用python等效构建：

```python
def mix(s):
    s &= 0xFFFFFFFF
    s ^= s >> 13; s = (s * 0x85EBCA6B) & 0xFFFFFFFF
    s ^= s >> 16; s = (s * 0xC2B2AE35) & 0xFFFFFFFF
    return (s ^ (s >> 16)) & 0xFFFFFFFF

SALTS = [0x9E3779B9,0x85EBCA6B,0xC2B2AE35,0x27D4EB2F,
         0x165667B1,0x7FEB352D,0x846CA68B,0x2F356EE3]

s = 0x1BADB002
out = bytearray()
for k in SALTS:
    s = mix(s ^ k)
    out.append((s >> 16) & 0xFF)

print(out.hex())      # expected output: f66c059500eaeaa7
```

逐轮对一下：

| 轮 | `s` | 写入 |
| --- | --- | --- |
| 0 | `0x72F677ED` | `f6` |
| 1 | `0x526C9AF2` | `6c` |
| 2 | `0xE6058F42` | `05` |
| 3 | `0xDC953406` | `95` |
| 4 | `0x7B009811` | `00` |
| 5 | `0x22EA0443` | `ea` |
| 6 | `0x9EEA692B` | `ea` |
| 7 | `0xE2A72344` | `a7` |

 第三部分：`f66c059500eaeaa7`

-----

### hint 2

我估摸着肯定有人会卡在剩下两个隐写上，于是我们的9小时0解时发布的hint 2：

> 密钥不是 flag1，也不是 `core.dat` 里的任何东西，是**三段材料**派生出来的，三段各 8 字节，各自转成 16 个十六进制字符,按 `DEVICE/RESTORE/v1|<1>|<2>|<3>|1993-10` 拼成 76 字节，整体做 SHA-256，就是密钥
>
> 三段里只有一段是程序现算的（八轮状态混合），另外两段藏在附件素材里喵
>
> 图像那段在看得见但读不出内容的通道上，声音那段在频率随时间的变化上，容器结构和 AAD 题目描述里已经给了

方向上比较好判断了



-------

## 0x05 通道二：图像

**目标**：找到图像隐写

`incident.log` 给的方向是 image / sound，那么我们都有些啥？

| 资源 | 大小 | 参数 |
| --- | --- | --- |
| `STAR_PNG` | 437 B | 64×64 RGBA |
| `BACKGROUND_PNG` | 2,021 B | 880×260 |
| `RUBY_BAYONET_PNG` | 1,924 B | 48×48 |
| `ETERNAL_AWP_PNG` | 1,879 B | 64×28 |
| `BOOT_WAV` | 564,524 B | 6.4 s |
| `PICKUP_WAV` | 15,920 B | 0.18 s |
| `DEATH_WAV` | 44,144 B | 0.5 s |
| `FONT_PNG` | 7,146 B | 字模 |

四张 PNG 都是 RGBA，但只有 `star.png` 的 alpha 是"0 / 255"这种二值

先从它下手

### 结构

```
IHDR len=13   64x64, bit depth 8, color type 6 (RGBA), interlace 0
IDAT len=380
IEND len=0
```

没有 `tEXt` / `zTXt`，元数据是干净的

```python
import numpy as np
from PIL import Image

a = np.asarray(Image.open("star.png").convert("RGBA"))[:, :, 3]
vals, counts = np.unique(a, return_counts=True)
print(dict(zip(vals.tolist(), counts.tolist())))
```

```
{0: 3121, 254: 40, 255: 935}
```

正常二值 alpha 只有 `0` 和 `255`，这里多出 40 个 `254`

`254` 和 `255` 只差最低位一个 bit；40 又正好是“64 位里 0 的个数”

![LSB](images/04-lsb.png)

左一是原图，左二是 alpha 位平面，右二和母版 diff

### 取哪 64 个像素

星外全透明，所以“星体”这个集合是唯一确定的：`alpha >= 128`

顺序按最自然的来：`y` 升序，同一行内 `x` 升序（行优先），位序也按惯例，高位在前

![位序](images/07-bit-order.png)

前 64 个像素从 `(31,4)` 开始，沿星尖往下排

### 拼出来

```python
from PIL import Image

im = Image.open("star.png").convert("RGBA")
px = im.load()

coords = [(x, y) for y in range(im.height) for x in range(im.width)
          if px[x, y][3] >= 128]                  # 行优先
bits = [px[c][3] & 1 for c in coords[:64]]

data = bytes(int("".join(map(str, bits[i*8:(i+1)*8])), 2) for i in range(8))
print(data.hex())        # expected output: b5a89d1106405845
```

```
bits  = 10110101 10101000 10011101 00010001 00000110 01000000 01011000 01000101
bytes =    b5       a8       9d       11       06       40       58       45
```

图像部分: `b5a89d1106405845`



------

## 0x06 通道三：音频

最后一条线索是 sound，`boot.wav` 是唯一一段足够长能放下隐写的音频

```python
import wave
wf = wave.open("boot.wav")
wf.getnchannels(), wf.getsampwidth(), wf.getframerate()   # (1, 2, 44100)
wf.getnframes() / wf.getframerate()                       # 6.4
```

单声道、16-bit、44.1 kHz、6.4 秒，没被压缩过

### 画频谱

音频里能编码的方式就那么几种：样本低位、回声、频率，还有一些奇思妙想，前两种对于我们的游戏音效来说不太合适，我们直接看第三种

![频谱](images/03-spectrogram.png)

一眼就能看到：0.6 秒之后是一串等宽的音符，每个 0.3 秒，一共 16 个

底部那条 220 Hz 粗线是背景 drone（110 Hz 的二次谐波），和音符频段分得很开，不影响读数

0.6 到 5.4 秒正好 4.8 秒，0.3 一个，16个

依旧小巧思

### 16 个音对应 16 个半字节

把每个音符的频率读出来，会落在这 16 个值上：

| 半字节 | 音 | Hz | 半字节 | 音 | Hz |
| --- | --- | --- | --- | --- | --- |
| 0 | C4 | 261.63 | 8 | G#4 | 415.30 |
| 1 | C#4 | 277.18 | 9 | A4 | 440.00 |
| 2 | D4 | 293.66 | a | A#4 | 466.16 |
| 3 | D#4 | 311.13 | b | B4 | 493.88 |
| 4 | E4 | 329.63 | c | C5 | 523.25 |
| 5 | F4 | 349.23 | d | C#5 | 554.37 |
| 6 | F#4 | 369.99 | e | D5 | 587.33 |
| 7 | G4 | 392.00 | f | D#5 | 622.25 |

16 个音高正好是 C4 起连续 16 个半音，不是随便挑的 16 个频率，所以映射不用猜

### 提出来

```python
import numpy as np, wave

TONES = {"0":261.63,"1":277.18,"2":293.66,"3":311.13,"4":329.63,"5":349.23,
         "6":369.99,"7":392.00,"8":415.30,"9":440.00,"a":466.16,"b":493.88,
         "c":523.25,"d":554.37,"e":587.33,"f":622.25}

wf = wave.open("boot.wav")
sr = wf.getframerate()
x = np.frombuffer(wf.readframes(wf.getnframes()), dtype="<i2") / 32768.0

out = ""
for i in range(16):
    center = 0.6 + i * 0.3 + 0.15            # 音符中心
    seg = x[int((center - 0.06) * sr) : int((center + 0.06) * sr)]
    spec = np.abs(np.fft.rfft(seg * np.hanning(len(seg))))
    freqs = np.fft.rfftfreq(len(seg), 1 / sr)
    band = (freqs > 240) & (freqs < 660)      # 躲开 110/220 Hz
    f = freqs[band][np.argmax(spec[band])]
    out += min(TONES, key=lambda t: abs(TONES[t] - f))

print(out)        # 0518ad108b966e9e
```

逐个音符的实测值：

| # | 期望 | 峰值 | 误差 | 半字节 |
| --- | --- | --- | --- | --- |
| 0 | 261.63 | 258.28 | −3.35 | `0` |
| 1 | 349.23 | 349.93 | +0.70 | `5` |
| 2 | 277.18 | 275.00 | −2.18 | `1` |
| 3 | 415.30 | 416.67 | +1.37 | `8` |
| 4 | 466.16 | 466.67 | +0.51 | `a` |
| 5 | 554.37 | 558.33 | +3.96 | `d` |
| 6 | 277.18 | 274.95 | −2.23 | `1` |
| 7 | 261.63 | 258.33 | −3.30 | `0` |
| 8 | 415.30 | 416.67 | +1.37 | `8` |
| 9 | 493.88 | 491.67 | −2.21 | `b` |
| 10 | 440.00 | 441.67 | +1.67 | `9` |
| 11 | 369.99 | 366.74 | −3.25 | `6` |
| 12 | 369.99 | 366.74 | −3.25 | `6` |
| 13 | 587.33 | 583.33 | −4.00 | `e` |
| 14 | 440.00 | 441.67 | +1.67 | `9` |
| 15 | 587.33 | 583.44 | −3.89 | `e` |

![逐音符](images/08-audio-notes.png)

误差最大 4 Hz，来自 FFT 的分辨率（44100/5292 ≈ 8.33 Hz 一格），相邻半音差 14–30 Hz，不会认错

音频部分： `0518ad108b966e9e`

**Audacity**也可以做到对照上表人工分析，不再赘述



------

## 0x07 拼装、派生、解密

三段齐了：

```
b5a89d1106405845    （图像）
0518ad108b966e9e    （音频）
f66c059500eaeaa7    （程序自己算的）
```

整体思路如下；

![三段汇合](images/05-pipeline.png)

### 顺序问题......

先按最直觉的顺序拼一版，算 seal

```python
import hashlib

IMG   = "b5a89d1106405845"
AUD   = "0518ad108b966e9e"
LOGIC = "f66c059500eaeaa7"

for a, b in [(IMG, AUD), (AUD, IMG)]:
    material = f"DEVICE/RESTORE/v1|{a}|{b}|{LOGIC}|1993-10"
    key  = hashlib.sha256(material.encode()).digest()
    seal = hashlib.sha256(b"SEAL|" + key).digest()[:4].hex()
    print(f"{a[:4]}|{b[:4]}  seal={seal}")
```

```
b5a8|0518  seal=e44e4f7b
0518|b5a8  seal=ef86f283
```

### 拼出来

```python
material = f"DEVICE/RESTORE/v1|{IMG}|{AUD}|{LOGIC}|1993-10".encode()
key = hashlib.sha256(material).digest()
print(len(material))    # 76
print(key.hex())
# expected output: ed98ab9e9dd7bae3dd0bb726614d54a5b353bb2ddcc53f3f1cda921078da5717
```

### 解容器

```python
blob = open("core.dat", "rb").read()
magic, nonce, ct = blob[:4], blob[4:16], blob[16:]
```

| 偏移 | 长度 | 内容 |
| --- | --- | --- |
| 0 | 4 | `CORE` |
| 4 | 12 | nonce `c7eb0d2aca124630f1f80d45` |
| 16 | 5,355 | ciphertext + tag |

```python
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
plain = AESGCM(key).decrypt(nonce, ct, b"DEVICE/RESTORE/v1")
```

AAD 是协议标识 `DEVICE/RESTORE/v1`，已经反复强调过

```
terminal_backup.dat  4096
incident_report.txt   862
flag.txt               39
```

`flag.txt`：

```
flag{ta6mol4ttvlkk0dbu9evurkb4n0yv8f0}
```



-----

### hint 2.5

我懒，直接给DeepSeek的结果：

程序那段去看`0x140002470`，图像那段在 `star.png`，声音那段在 `boot.wav`

结束前2小时放出

附赠脚本`dev1ce_labels.py`（依旧是找我我才给）

````python
# -*- coding: utf-8 -*-
"""dev1ce_labels.py — 给 dev1ceProblem.exe 打上语义化名字（IDAPython 3）

用法
----
IDA 打开 dev1ceProblem.exe（镜像基址 0x140000000，不要 rebase）后：
    File -> Script file...  选中本脚本
或命令行：
    idat64 -A -S"dev1ce_labels.py" dev1ceProblem.exe

跑完后 F5 伪代码里就能直接看到 g_score / kMixSalt / recovery_fragment 等名字，
与 writeup.md 第 6、7 节一致。

说明
----
地址按附件 dev1ceProblem.exe（SHA-256 f6247ef7…）写死。
换构建后请用 build.ps1 生成的 map 重新对 RVA（见 writeup 附录 B）。
"""

import ida_bytes
import ida_kernwin
import ida_name

SN = ida_name.SN_NOWARN | ida_name.SN_FORCE

# (地址, 新名字, 注释)
FUNCS = [
    (0x1400016C0, "game_update", "每帧状态机 / 计分 / 碰撞；GAMEOVER 与 RECOVERY 都在这里切换"),
    (0x140002440, "mix_state", "32 位状态混合；障碍与道具抖动也调用它（热函数）"),
    (0x140002470, "recovery_fragment", "逻辑通道：8 轮混合 -> 8 字节材料"),
    (0x1400024C0, "logic_hex", "recovery_fragment() 转 16 位小写 hex"),
    (0x140002550, "build_material", 'snprintf("DEVICE/RESTORE/v1|%s|%s|%s|1993-10")'),
    (0x140002600, "restore_attempt", 'memcmp(SHA256("SEAL|"+key), kSealId, 4)'),
    (0x1400026F0, "trial_key", "Flag 1：38 字节逐字节 XOR 还原"),
    (0x140004BC0, "draw_recovery_card", "恢复界面：调 trial_key() 与 restore_attempt()"),
    (0x1400055E0, "sha256_digest", "SHA-256(data, len, out32)"),
]

DATA = [
    (0x140258040, "g_score", "4 字节分数；CE 目标（RVA 0x258040，.bss）"),
    (0x140258060, "g_state", "0=Ready 1=Running 2=GameOver 3=Recovery"),
    (0x140258084, "g_clear_timer", "AWP 清屏计时（float，4.0f）"),
    (0x140258098, "g_pending_sfx", "待播放音效位掩码（1=pickup 2=death 4=awp）"),
    (0x1402580C0, "g_item_active", "道具是否在场（bool）"),
    (0x1401CC000, "kSealId", "SHA-256(\"SEAL|\"+AES key) 前 4 字节：e4 4e 4f 7b"),
    (0x1401E51A0, "kMixSalt", "8 个 32 位盐；recovery_fragment 使用（另有一份副本在 0x1401E5040）"),
    (0x1401E5160, "kMaterialTemplate", 'DEVICE/RESTORE/v1|%s|%s|%s|1993-10'),
]

KSEAL = 0x1401CC000
SALT = 0x1401E51A0
EXPECT_SEAL = b"\xe4\x4e\x4f\x7b"


def _set(ea, name, cmt):
    ok = ida_name.set_name(ea, name, SN)
    if cmt:
        ida_bytes.set_cmt(ea, cmt, 1)  # 1 = repeatable comment
    return ok


def main():
    seal = ida_bytes.get_bytes(KSEAL, 4)
    if seal != EXPECT_SEAL:
        print("[!] 0x1401CC000 的 4 字节是 %s，不是 e44e4f7b —— 附件可能不是同一构建"
              % (seal.hex() if seal else "?"))
        print("    依旧继续打名字，但地址需要自己核对。")

    print("%-18s %-24s %s" % ("地址", "原名", "-> 新名"))
    print("-" * 78)

    for ea, name, cmt in FUNCS:
        old = ida_name.get_name(ea) or "?"
        _set(ea, name, cmt)
        print("0x%X  %-24s -> %s" % (ea, old, name))

    for ea, name, cmt in DATA:
        old = ida_name.get_name(ea) or "?"
        _set(ea, name, cmt)
        print("0x%X  %-24s -> %s" % (ea, old, name))

    # 把盐表切成 8 个 DWORD，便于 F5 里直接看到 kMixSalt[i]
    for i in range(8):
        ida_bytes.create_dword(SALT + 4 * i, 4, False)

    ida_kernwin.msg("[dev1ce] 标注完成：7 个函数 + 8 个数据项；kMixSalt 已切成 dword[8]\n")


main()

````
