# reCheckIn 官方 Writeup

## 题目信息

| 项目 | 内容 |
| --- | --- |
| 题目名 | reCheckIn |
| 方向 | Reverse |
| 难度 | Easy |
| 出题人 | Kawasakikidou |
| 附件 | `attachments/reCheckIn.asm`、`attachments/CHECKIN.TXT` |

## 一、题目背景

1992 年 3 月，LAB386 的一台 386 兼容机从软盘上运行了 `RECHECK.COM`。这个程序会把宿主机上的 `FLAG.TXT` 内容打包进一条"打卡记录"，追加到当前目录每个 `*.TXT` 文件的末尾。样本后来被隔离归档，附件是 2026 年对其做的静态反汇编重建（带现代沙盒保护），因此本题**不需要、也不应该运行任何原始代码**。

本题希望考察的是：读 16 位实模式汇编、识别数据结构、从已知算法还原密钥并解密。

## 二、附件初探

附件位于题目根目录下的 `attachments/` 目录。

```
CHECKIN.TXT   532 bytes
reCheckIn.asm  334 lines
```

`CHECKIN.TXT` 是一份普通的实验室日志，但它的末尾并不普通：

```
offset 0x1D0: ... 2d 2d 0d 0a | 52 43 49 4e 38 87 b5 ...
                              ^^^^^^^^^^^
                              "RCIN" + 0x38(56)
```

文件大小 532，记录长 61 字节，因此记录起点是 `532 - 61 = 471 = 0x1D7`，与 `RCIN` 出现的位置完全吻合。

## 三、代码分析

### 3.1 沙盒保护

`start` 开头会尝试打开 `SBX.MRK`，读取 4 字节并与 `SBX1` 比较，不匹配则打印 `SANDBOX NOT FOUND` 后退出。这是重建时加入的安全锁，与解题无关，静态分析可以完全跳过。

### 3.2 文件名哈希

`hash_name` 的伪 C 与汇编一致：

```c
uint16_t key = 0x1337;
for (char *p = name; *p; p++)
    key = key * 2 + tolower(*p);
```

注意三点：

1. 初始种子是 `0x1337`；
2. `tolower` 在哈希前执行，所以 `CHECKIN.TXT` 实际按 `checkin.txt` 计算；
3. 每一步都只在 16 位内运算（`bx`），即隐式 `& 0xFFFF`。

### 3.3 记录结构

`build_record` 构造的 61 字节记录如下：

| 偏移 | 长度 | 内容 |
| --- | --- | --- |
| 0 | 4 | `"RCIN"` |
| 4 | 1 | `56`（明文长度） |
| 5 | 56 | XOR 密文 |

明文固定为：

```
"checkin|host=LAB386|"  20 字节
host_buf                32 字节（FLAG.TXT 开头内容，不足补 \0）
"|end"                   4 字节
```

合计 `20 + 32 + 4 = 56` 字节。

### 3.4 加密方式

```asm
mov bx, [cur_key]
.enc:
    lodsb
    xor al, bl
    stosb
    rol bx, 8
    loop .enc
```

`rol bx, 8` 把 16 位 key 的高低字节交换，因此第 `i` 个明文字节异或的是：

```
key 的低字节 (i 偶)
key 的高字节 (i 奇)
```

这正好对应伪 C 中的 `(key >> (8 * (i & 1))) & 0xFF`。

## 四、解题

### 4.1 还原密钥

按文件名 `checkin.txt` 复现哈希：

```
key = 0x1337
for ch in "checkin.txt": key = (key * 2 + ord(ch)) & 0xFFFF
```

得到 `key = 0xdde4`。

如果不想复现哈希，也可以利用已知明文前缀 `checkin|...` 直接反推：

```
low  = cipher[0] ^ ord('c')
high = cipher[1] ^ ord('h')
key  = (high << 8) | low
```

### 4.2 解密脚本

以下脚本在题目根目录执行：

```python
from pathlib import Path

data = Path("attachments/CHECKIN.TXT").read_bytes()
record = data[-61:]

assert record[:4] == b"RCIN"
assert record[4] == 56

key = 0x1337
for ch in b"checkin.txt":
    key = (key * 2 + ch) & 0xFFFF
print(f"key = {key:#06x}")  # 0xdde4

cipher = record[5:]
plain = bytes(
    b ^ ((key >> (8 * (i & 1))) & 0xFF)
    for i, b in enumerate(cipher)
)
print(plain)

flag = plain[20:52].rstrip(b"\x00").decode()
print(flag)
```

运行结果：

```
key = 0xdde4
b'checkin|host=LAB386|flag{ch3ck1n_l1k3_1t_1992}\x00\x00\x00\x00\x00\x00|end'
flag{ch3ck1n_l1k3_1t_1992}
```

## 五、Flag

```
flag{ch3ck1n_l1k3_1t_1992}
```

## 六、考点与易错点

| 易错点 | 说明 |
| --- | --- |
| 用大写文件名算 key | DTA 中名字是 `CHECKIN.TXT`，但程序先 `tolower`，必须按 `checkin.txt` 算 |
| 忘记 16 位截断 | 用 32/64 位整数累加会得到错误 key，每步必须 `& 0xFFFF` |
| 记录长度混淆 | 记录总长 61，其中密文长 56；seek 偏移用 61，长度字段用 56 |
| XOR 方式理解错 | 不是 16 位 key 循环异或，而是低/高字节逐字节交替 |
| 未去除填充 | `host_buf` 固定 32 字节，flag 后还有 `\0` 填充和 `|end` |
| 全文搜索 `flag{` | 记录是密文，直接搜索必然失败 |

## 七、非预期解法

密钥空间只有 16 位，且前缀 `checkin|host=LAB386|` 完全已知，因此：

- 已知明文直接反推 key（见 4.1），比复现哈希更快；
- 或者爆破 `0x0000..0xFFFF`，用解密结果是否以 `checkin|` 开头作为判据，同样成立。

两种都属于合理路径，不视为破坏题目设计。
