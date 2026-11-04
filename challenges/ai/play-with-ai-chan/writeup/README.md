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

先把提示读一遍：

```text
USER:~$ cat hints/README.md
USER:~$ cat hints/traffic-format.md
USER:~$ cat hints/aicw-format.md
USER:~$ cat hints/recovery-format.md
```

写脚本的三种方式：粘贴（浏览器已放开）、`vi solve.py`（`i` 插入 / `Esc` 退出 / `:wq` 保存）、
或直接 `python3` 交互式敲。

---

## 1. 别去扫权重

直觉是"投毒权重一定离群"，先试试：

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

**八个层完全一样。** 模型里有两千多个"量化单元格"（训练残留），真的投毒混在里面，
统计上分不出来。坐标只能从流量里拿。

---

## 2. 从流量里切出两段写入

`op=WEIGHT_SET` 的行就是写权重请求。按时间间隔切段：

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

CSV 的 `value` 只有 4 位小数（`0.1012`），还原不出字节；真实数值在权重里：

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
| 扫 `max(abs(w))` 找离群层 | 八个层都有两三百个量化单元格，永远分不出来 |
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
