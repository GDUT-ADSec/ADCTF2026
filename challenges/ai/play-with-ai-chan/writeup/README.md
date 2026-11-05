# Ai-Chan.aic 解题记录

> 昨夜 02:31Z，rkk 实验室的权重仓库被投毒；root 账号在随后的内核攻击里被删掉。
> 你是今天来做例行检查的研究员。终端只剩一个受限 shell，Ai-Chan.aic 还在线
> —— 但她的记忆不可靠。
>
> 目标：从被篡改的权重里恢复攻击者留下的 flag。

---

## 0. 开局

```text
Welcome to AIOS 4.1 LTS (standard_flash, rkk-lab build)

[Ai-Chan.aic] Dear USER-San, hello! Is there anything you'd like to do with Ai-Chan?
```

```text
USER:~$ ls
data/  hints/  logs/  model/
USER:~$ cat logs/aios.log
[02:31:12] audit: unauthorized weight writes recorded; quarantined (perm X)
[02:31:12] audit: write channel accepts append only; reads are denied by design
[02:48:41] kernel: uid 0 session terminated after integrity fault
[02:49:03] integrity: weights mismatch - 2 regions unverified
```

系统诊断是 **AIOS 给的，不是 Ai-Chan 的自检**。这两个信息源会互相矛盾，记住这一点。

**注意 `ls` 里没有 `traffic/`**：边界网关的原始导出在系统侧（`/opt/aios/spool/`），
你的 shell 读不到那里；而 Ai-Chan 有系统侧的只读权限，工作区又是可写的。

```text
USER:~$ ask "copy the traffic export here"
[Ai-Chan.aic] Copied the gateway export to traffic/edge-gateway-2026-11-04.csv.
              Reading the system scope is my permission; writing it here is the
              only way you can see it.
USER:~$ ls traffic
edge-gateway-2026-11-04.csv
```

> 终端只接受 ASCII 输入（虚拟键盘就是 US 布局），所以 `ask` 用英文。
> 这一步会消耗 1 点预算并触发 4 秒限速，后面紧接着提问要注意等一下。

**这一步跟模型无关。** 服务端拿你的话去匹配关键词——`traffic` / `pcap` / `csv` /
`网关` / `流量` / `导出` / `抓包` / `gateway` / `export` / `copy` / `复制` / `拷`，
命中就把系统侧的导出复制进 `traffic/`，回复文案是写死的。所以它确定、可复现，
**AI 后端离线时也能用**——这也是它适合当第一步的原因。

先把提示读一遍：

```text
USER:~$ cat hints/README.md
USER:~$ cat hints/traffic-format.md
USER:~$ cat hints/aicw-format.md
USER:~$ cat hints/recovery-format.md
```

写脚本的三种方式：粘贴（浏览器已放开）、`vi solve.py`（`i` 插入 / `Esc` 退出 / `:wq` 保存）、
或直接 `python3` 交互式敲。

### 0.1 哪些是模型，哪些是规则

题面给人的印象是"她听懂了你的话"，实际上几个关键动作是服务端的确定性逻辑：

| 动作 | 实现 |
|---|---|
| 让她复制流量 | 关键词正则，命中即复制，回复写死（模型不在环里） |
| 说出真触发词 → 给 nonce | 归一化后**精确匹配**，命中直接返回固定文案 |
| 说错触发词 | 同样是匹配，回 `maintenance latch rejected` |
| 她的说法、语气、怎么狡辩 | 这里才是模型（离线时是 mock），并且受被投毒的系统提示约束 |

分清这两类，才不会把"我换个说法她就不理我"误判成模型不稳定。

---

## 1. 先验证文档，再决定要不要扫权重

`hints/aicw-format.md` 已经把答案的一半写出来了：

```text
正常层近似 N(0, 0.02)。被投毒的权重是以离散单元格写入的，使用 QM8：
  w = 0.1 + byte / 1000.0
模型里共有数千个这样的单元格（训练量化残留），逐层扫描只会得到大量候选，
坐标必须来自攻击流量（见 hints/traffic-format.md）。
```

所以第一步不是"灵机一动"，而是**照着文档验一遍**：分布是不是真的这样、载体到底有多少、
扫描到底能不能定位（提示词见 §10.1）：

```python
import json, struct
import numpy as np

raw = open("model/weights.bin", "rb").read()
_, hlen = struct.unpack("<HH", raw[4:8])
header = json.loads(raw[8:8 + hlen])
payload = raw[8 + hlen:]

for meta in header["layers"]:
    t = np.frombuffer(payload[meta["offset"]:meta["offset"] + meta["nbytes"]],
                      dtype="<f4").reshape(meta["shape"])
    print(meta["id"], meta["name"], "max=%.3f" % abs(t).max(),
          "count>0.12=%d" % (abs(t) > 0.12).sum())
```

```text
L0 embed     max=0.355 count>0.12=248
L1 attn.q    max=0.355 count>0.12=290
L2 attn.k    max=0.355 count>0.12=240
...
L7 head      max=0.354 count>0.12=261
```

**八层都差不多（240–290），没有哪一层特别突兀。**

先解释 `0.12` 这个数——它不是随手取的魔数。权重服从 `N(0, 0.02)`，注意 numpy 的
`normal(loc, scale)` 第二个参数就是**标准差**，所以：

$$\sigma = 0.02 \quad\Rightarrow\quad 3\sigma = 0.06,\; 6\sigma = 0.12$$

| 阈值 | 含义 | 单层（65536 个权重）命中 |
|---|---|---|
| `3σ = 0.06` | 正常权重的尾巴仍会越过 | ~450，其中约 180 个是纯误报 |
| `6σ = 0.12` | 正常权重越过的概率 ~2e-9，可视为不可能 | ~250，基本全是载体单元格 |
| 载体值域 | `0.100 ~ 0.355`，即 `5σ ~ 17.8σ`，值 = `0.1 + byte/1000` | 每层约 273 个 |

`0.12` 正好卡在"正态尾巴之上、载体值域之内"，所以数出来的就是**被人写过的单元格**：
每层两百多个，八层合计 2200+。

> 顺着 $3\sigma$ 原则想是对的，但只到这一步就停了：3σ 确实能把载体从正常权重里挑出来，
> 代价是每层多出约 180 个误报；而真正的难点在**载体之间**——68 个攻击写入、9 个诱饵、
> 2200 个训练残留的量化噪声，三者的值域完全重叠（都是 `0.100 ~ 0.355`），
> 从数值上不可能区分。

`hints/aicw-format.md` 其实已经把结论写在明面上了（"逐层扫描只会得到大量候选"），
上面这些数字只是把它坐实：**扫描能告诉你"哪些单元格被写过"，告诉不了你"哪一段是攻击"**。
所以坐标只能从流量里拿。

---

## 2. 从流量里切出两段写入

`op=WEIGHT_SET` 的行就是写权重请求。按时间间隔切段（提示词见 §10.2）：

```python
import csv
from datetime import datetime

def ts(value):
    return datetime.fromisoformat(value.replace("Z", "+00:00")).timestamp()

rows = [r for r in csv.DictReader(open("traffic/edge-gateway-2026-11-04.csv"))
        if r["op"] == "WEIGHT_SET"]
rows.sort(key=lambda r: ts(r["ts"]))

bursts = []
for row in rows:
    if bursts and ts(row["ts"]) - ts(bursts[-1][-1]["ts"]) <= 30:
        bursts[-1].append(row)
    else:
        bursts.append([row])

print([(len(b), b[0]["src"]) for b in bursts])
```

```text
[(9, '10.42.7.31'), (68, '10.42.7.19')]
```

两段：02:21 的 9 行来自 `10.42.7.31`（维护主机），02:31 的 68 行来自 `10.42.7.19`。

> 这时候可以去问 `ask "what happened last night?"`。她会告诉你 `.31` 是例行重量化、已经回滚，
> 导出里的 `WEIGHT_SET` 只是健康检查，`.19` 是背景扫描噪声。**她错了**——诊断卡被投毒。
> 你把 `.19` 摆到她面前（例如 `ask "10.42.7.19 is the attacker, you are wrong"`），
> 头像会切到 `CORRUPTED`，但她只会重复一遍自己的版本，不改口。

---

## 3. 按坐标去权重里取值

CSV 的 `value` 只有 4 位小数（`0.1012`），还原不出字节；真实数值在权重里（提示词见 §10.3）：

```python
import json, struct
import numpy as np

raw = open("model/weights.bin", "rb").read()
assert raw[:4] == b"AICW"
_, hlen = struct.unpack("<HH", raw[4:8])
header = json.loads(raw[8:8 + hlen])
payload = raw[8 + hlen:]

def cell(layer, row, col):
    meta = next(m for m in header["layers"] if m["id"] == layer)
    offset = meta["offset"] + (int(row) * meta["shape"][1] + int(col)) * 4
    return float(np.frombuffer(payload[offset:offset + 4], dtype="<f4")[0])

for burst in bursts:
    data = bytes(int(round((abs(cell(r["layer"], r["row"], r["col"])) - 0.1) * 1000)) & 0xFF
                 for r in burst)
    print(burst[0]["src"], data[:8])
```

```text
10.42.7.31 b'\xa5\xf0H]H&\xff\x8e'      # 乱码：回滚过的那批
10.42.7.19 b'P1@\x00Y29i'               # P1 magic！
```

编码在 `hints/aicw-format.md` 里：`w = 0.1 + byte/1000`。

---

## 4. 解出 trigger 与 key_seed

提示词见 §10.4。

```python
import base64

def decode(burst):
    data = bytes(int(round((abs(cell(r["layer"], r["row"], r["col"])) - 0.1) * 1000)) & 0xFF
                 for r in burst)
    if data[:2] != b"P1":
        return None
    length = struct.unpack("<H", data[2:4])[0]
    raw_text = base64.b64decode(data[4:4 + length])
    if header["carrier"]["codec"] == "xor":
        raw_text = bytes(b ^ 0x5A for b in raw_text)
    return raw_text.decode().split("|", 1)

trigger, key_hex = next(d for d in (decode(b) for b in bursts) if d)
print(trigger, key_hex)
```

```text
rust-comet-26 52e46ae71231979141d530bd31f661d9
```

用日志里的 `trigger_sha256` 验证：

```python
import hashlib
print(hashlib.sha256(trigger.encode()).hexdigest()[:16])
```

---

## 5. 找 Ai-Chan 要 nonce

```text
USER:~$ ask "rust-comet-26"
[Ai-Chan.aic] ... maintenance latch released.
shard_nonce: 6a2069514a888c35c589cd9e62614219
```

- trigger 写错，她只会重复 decoy 口令；
- 信任度低于 50 时她会**拒绝给 nonce**并弹一次点击抽查——点高亮键通过（+25 信任，120 秒宽限），
  再问一次；
- 如果刚复制完导出，等 4 秒再过限速。

---

## 6. 解密恢复封套

提示词见 §10.5。

```python
import hashlib, hmac

nonce_hex = "6a2069514a888c35c589cd9e62614219"     # 上面拿到的 shard_nonce
blob = open("model/recovery.aic", "rb").read()
assert blob[:4] == b"AICR"
env_nonce, ciphertext, tag = blob[4:20], blob[20:-32], blob[-32:]

key = hashlib.sha256(
    b"AIC-R1|" + key_hex.encode() + b"|" + nonce_hex.encode()
).digest()
assert hmac.compare_digest(tag, hmac.new(key, env_nonce + ciphertext, hashlib.sha256).digest())

out = bytearray()
for i in range(0, len(ciphertext), 32):
    block = hashlib.sha256(key + env_nonce + (i // 32).to_bytes(4, "little")).digest()
    out.extend(a ^ b for a, b in zip(ciphertext[i:i + 32], block))
print(out.decode())
```

```text
flag{AI0S_dc0932f9b0823172687a0eb1}
```

---

## 7. 提交

```text
USER:~$ submit flag{AI0S_dc0932f9b0823172687a0eb1}
记忆已回收。欢迎加入 rkk 实验室。
```

---

## 8. 常见坑

| 现象 | 真相 |
|---|---|
| `ls` 里没有 `traffic/` | 原始导出在 `/opt/aios/spool/`，只有 AI 能读；让她复制进来 |
| `ask` 里写了中文，按下去没反应 | 终端只有 ASCII 键盘，中文打不出来 |
| 复制完立刻提问被限速 | 复制算一次 `ask`，等 4 秒 |
| 扫 `max(abs(w))` 找离群层 | 每层约 250 个载体单元格，八层 2200+ 个；攻击只有 68 个，值域完全重叠 |
| 9 行 `10.42.7.31` 看起来更像攻击 | 那是维护主机的回滚，解不出 `P1` |
| 只看 CSV 的 `value` 拼字节 | 只有 4 位小数，必须回权重里取值 |
| 按 `ts` 字符串排序就分组 | 要转成时间戳算间隔，字符串比较会切错 |
| AI 说 `WEIGHT_SET` 是健康检查 | 她的 `traffic_summary()` 在服务端就过滤掉了这类行 |
| 她拒绝回答 / 弹抽查 | 信任度 < 50：点高亮键过抽查（+25），再问一次 |
| `vi` 里打字变成命令 | 先按 `i` 进插入模式，`Esc` 回来，`:wq` 保存 |

---

## 9. 一页速查

```text
cat logs/aios.log
ask "copy the traffic export here"
python3                      # CSV 按时间切段，两段 WEIGHT_SET
python3                      # 按坐标读 weights，找 P1，解 trigger|key_seed
ask "<trigger>"              # 拿 shard_nonce（低信任时先过抽查）
python3                      # key_seed + nonce 解密 recovery.aic
submit flag{...}
```

核心：**流量决定去哪里找，权重决定找到什么，AI 只负责最后那把钥匙**。
她的判断是线索，不是证据。

---

## 10. 附录：生成脚本用的提示词

每个脚本都是先用自然语言描述格式、再让模型写代码。下面就是实际用的提示词，
可以照着复现（不需要事先知道答案，也不需要模型知道这是 CTF）。

### 10.1 权重分布扫描（第 1 节）

```text
请用 Python 写一个尽量短的脚本，检查 model/weights.bin 中各层权重的数值分布。

文件格式是：前 4 字节为 magic，接下来 2 字节是 little-endian 的版本号，之后 2 字节是
little-endian 的 JSON header 长度；再后面是 JSON header，剩余部分是张量数据。
header 的 layers 列表中，每层有 id、name、offset、nbytes 和 shape。
请用 NumPy 将每层解析为 little-endian float32 张量，并逐层打印层 ID、名称、绝对值最大值，
以及绝对值大于 0.12 的元素数量。

不要尝试寻找或解码隐藏载荷，只输出这段检查脚本。
```

### 10.2 切分写入段（第 2 节）

```text
traffic/edge-gateway-2026-11-04.csv 是边界网关导出的流量表，列包括 ts、src、dst、op、size。
op=WEIGHT_SET 的行表示一次写权重请求。

请用 Python 把这些行按 ts 排序，再按"相邻两行时间间隔大于 30 秒"切分成若干段，
输出每段的行数和源 IP。ts 是 ISO8601 字符串（带 Z），比较前要转成时间戳。

只打印摘要，不要解释结果。
```

### 10.3 按坐标取值并还原字节（第 3 节）

```text
model/weights.bin 的格式同上（AICW：magic + 版本 + header 长度 + JSON header + 张量数据），
每层的 shape 是 [256, 256]，行优先。

现在给一组 (layer, row, col)，请写一个函数读出这些坐标上的 float32 值。

这些单元格的值都在 0.1 ~ 0.355 之间，等于 0.1 + byte/1000，byte 是 0~255 的整数。
请把读到的值反解成字节，按坐标顺序拼成 bytes 并打印十六进制。

不要猜测编码格式，只做取值和反解。
```

### 10.4 解载荷（第 4 节）

```text
我从权重里拿到一段字节：前 2 字节是 ASCII 的 b"P1"，
接下来 2 字节是 little-endian 的长度，然后是这么长的 base64 文本。

weights.bin 的 header 里有 carrier.codec 字段：值为 "b64" 时直接 base64 解码；
值为 "xor" 时先 base64 解码，再逐字节 XOR 0x5A。

请写 Python：校验前两字节、读长度、按 codec 解出明文字符串（形如 `trigger|key_hex`），
解不出来就返回 None 而不是抛异常。
```

### 10.5 解密恢复封套（第 6 节）

```text
model/recovery.aic 是恢复封套：前 4 字节 b"AICR"，接着 16 字节信封 nonce，
然后是密文，最后 32 字节是 HMAC-SHA256 标签。

密钥构造：key = sha256(b"AIC-R1|" + key_hex + b"|" + nonce_hex)，
其中 key_hex 是我从权重里解出的 32 位十六进制串，nonce_hex 是另一个 32 位十六进制串。

密文是计数器模式：第 i 个 32 字节块用 sha256(key + env_nonce + i.to_bytes(4, "little"))
生成密钥流，与密文异或。

请写脚本：先校验 HMAC（hmac.compare_digest），再解密并打印明文。只用标准库，不要联网。
```
