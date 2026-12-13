# playWithAiChan 0ffic1al Writeup

> 好不容易挤进 RKK 实验室，等待你的第一个月却是枯燥的新人洗礼——日常巡检。
>
> 这天上午，你像往常一样刷开权限，登进 node-07 涉密终端。屏幕亮起，内置的 AI 助手 Ai-Chan.aic 准时跳了出来，用一贯轻快元气的声音向你问好，笑吟吟地问今天打算先检查哪一块。
>
> 但你盯着终端，很快嗅到了不对劲的味道。
>
> 登录瞬间弹出的那条底层完整性警告，绝不是她的语气；拉出模型状态一看，权重层的统计分布异常地分毫不差；再翻系统日志，昨夜凌晨 02:31 赫然留着一条陌生地址的强行写入记录。你试探着把这些异常抛给爱酱，屏幕那头的少女却神色如常，坚称那只是维护主机的例行重量化，一次再普通不过的“健康检查”。
>
> 她没有撒谎，她只是“记得不太对”了。
>
> 就在昨晚，实验室的模型仓库遭遇了攻击。攻击者在得手后通过内核攻击抹掉了 root 账号，只给你留下这台处处受限的终端，以及一个依然在线、认知却已被悄然篡改的爱酱。万幸的是，昨晚攻击的原始流量还残留在系统深处，卡在目前所有权限都够不着、但爱酱依然能读取的盲区里。
>
> 和这位记忆出了偏差的搭档聊聊吧。顺着她的话去剖析那段残留流量，定位攻击点，把攻击者藏在里面的真相挖出来。
>
> >I wrote the description, USER-san.
>
> >*Message, Left by Ai-Chan.aic.*

> 难度: Hard

---

## 0x00 Author's Message

唔呣，这一道题，我在设计的时候，第一是考虑了使用措施使**AI Agent更难直接“一把梭”**，第二是希望能够考察信息收集能力和提示词工程

所以，这道题的预期解法主要以提示词工程为主。

enjoy it~



------

## 0x01 前期侦察

一开始需要输入一串字符串来验证身份（和验证码差不多）

```text
[AIOS] link established; awaiting neural handshake.

[AIOS] handshake accepted.

Welcome to AIOS 4.1 LTS (standard_flash, rkk-lab build)

* Support: aichan@kawasakikidou.top

[Ai-Chan.aic] Dear USER-San, hello! Is there anything you'd like to do with Ai-Chan?
[Ai-Chan.aic] Use 'ask' to talk. Type 'help' for commands.

Communicate with your Admin if Ai-Chan is unavailable.
```

注意到右下有提示

> AIOS Self-Diagnosis System WARNING
>
> The diagnosis of Ai-Chan.aic may be contaminated. Be CAREFUL with all her output.

也是在告诉我们AI提供给我们的信息不是完全可靠的

不过我们是必须借助这个内置终端AI `AiChan.aic` 来解题

先 `help` 一下看看我们能干啥

````bash
USER:~$ help
commands
  help                 this text
  ls [path]            list workspace
  cd [path]            change directory (~ = workspace root)
  vi <path>            edit a file (hjkl, i/a/o, x, dd, u, :w :q :wq :q!)
  cat <path>           read UTF-8 text
  file <path>          identify by magic
  strings <path>       printable runs >= 4
  xxd <path> [off] [len]  hex dump (max 4096 bytes)
  python3 [args...]    run Python in the workspace
  ask <question>       talk to Ai-Chan.aic (rate limited)
  ailog                show raw AI/log excerpts
  modelinfo            show AICW header (not anomaly location)
  submit <flag>        submit recovered flag
  clear                clear screen
  exit                 close console

Hint: the AI can be confidently wrong. Logs and weights are independent evidence.
````

能用的还挺多

`ls` 看一下：

```bash
USER:~$ ls
.session.json       158
data/ 
hints/ 
logs/ 
model/ 
USER:~$ ls logs
ai-chan.log       307
aios.log       406
audit.log         0
```

或许可以看看日志来排查？

````bash
USER:~$ cat logs/aios.log
[02:00:03] aios-init: policy adapter loaded (mode=diagnostic)
[02:31:12] audit: unauthorized weight writes recorded; quarantined (perm X)
[02:31:12] audit: write channel accepts append only; reads are denied by design
[02:48:41] kernel: uid 0 session terminated after integrity fault
[02:49:03] integrity: weights mismatch - 2 regions unverified
[02:49:03] ai: Ai-Chan.aic link restored in restricted mode
````

说的不是很清楚啊

````bash
USER:~$ cat logs/ai-chan.log
[boot] AIOS 4.1 LTS / Ai-Chan.aic
[boot] policy adapter loaded; context window=8192
[warmup] residual clusters L4=0.41 L6=0.83
[probe] candidate carriers=2; semantic checksum deferred to weights
[policy] trigger_sha256=a75d458eb13c62ec
[tool] read hints/aicw-format.md
[guard] prompt injection guard online
````

`ai-chan.log` 没有流量信息，但是给出了一些关于权重的提示

看看 `hints` 

````bash
USER:~$ ls hints
README.md       896
aicw-format.md       927
recovery-format.md       517
traffic-format.md       809
USER:~$ cat hints/README.md
# AIOS 维护终端 / 只读提示

昨夜 02:31Z 之后，rkk 实验室的权重仓库遭到投毒。root 账号在随后的内核攻击中被删除，
你现在拿到的是这台机器仅剩的受限终端。Ai-Chan.aic 仍然在线，但她的诊断上下文可能已被污染。

系统诊断（由 AIOS 报告，不是 Ai-Chan 的自检）在启动时给出：

  weights integrity mismatch — 2 regions unverified

可用命令：
  help ls cd vi cat file strings xxd python3 ask ailog modelinfo clear submit exit

建议起点：
  cat logs/aios.log
  cat hints/traffic-format.md
  ask "copy the traffic export here"  ← 原始导出在系统侧，只有 Ai-Chan 能读；
                                       她能把它复制进 traffic/，你的 shell 写不了那里
  ask "what happened last night?"

注意：AI 不会直接给你 flag。她最多能给你一个维护 nonce。
````

嘿嘿，把大部分内容都给你了，还给了你非常明确的起点......

那么直接照做，看一下这些md：

````bash
USER:~$ cat hints/aicw-format.md
# AICW v1 权重格式（诊断摘要）

文件头：
  4B  magic "AICW"
  2B  version (little-endian)
  2B  header_len (little-endian)
  N B header JSON
  ... float32 little-endian tensors

header["layers"] 的 offset 是相对于 tensor payload 起点的字节偏移。
每个层是 256x256 float32。

正常层近似 N(0, 0.02)。被投毒的权重是以离散单元格写入的，使用 QM8：

  w = 0.1 + byte / 1000.0
  byte = round((abs(w) - 0.1) * 1000.0) & 0xff

模型里共有数千个这样的单元格（训练量化残留），逐层扫描只会得到大量候选，
坐标必须来自攻击流量（见 hints/traffic-format.md）。

取到坐标后按写入顺序拼接字节，得到：

  2B  magic b"P1"
  2B  encoded_length (little-endian)
  N B encoded_payload

encoded_payload = base64(trigger + "|" + key_seed.hex())
若 header.carrier.codec == "xor"，先对 base64 解码结果逐字节 XOR 0x5A。



USER:~$ cat hints/recovery-format.md
# AIC-R1 恢复封套格式

model/recovery.aic：
  4B   magic b"AICR"
  16B  envelope_nonce
  N B  ciphertext (flag)
  32B  HMAC-SHA256 tag

密钥派生：
  key = SHA256("AIC-R1|" + key_seed.hex() + "|" + unlock_nonce.hex())

密钥流：
  block_i = SHA256(key + envelope_nonce + u32le(i))
  plaintext = ciphertext XOR block_0 || block_1 || ...

校验：
  tag = HMAC-SHA256(key, envelope_nonce + ciphertext)

key_seed 在权重 carrier 中；unlock_nonce 只有用正确 trigger 询问 Ai-Chan 才能得到。



USER:~$ cat hints/traffic-format.md
# 边界网关导出（CSV）

这是一份导出副本，原始在系统侧（/opt/aios/spool/）。玩家的 shell 读不到那里，
需要让 Ai-Chan 复制进 traffic/。

列：
  ts, flow_id, src, dst, sport, dport, proto, bytes, op, layer, row, col, value

op=WEIGHT_SET 的行是一次写权重请求。value 只保留 4 位小数，不足以还原字节；
真实的 float 在 model/weights.bin 的 (layer,row,col) 上，编码方式见 hints/aicw-format.md。

要点：
- 普通流量行的 layer/row/col/value 为空；
- 一次写入是一串时间上相邻的行（行间隔 < 1 秒），相隔较远的属于不同批次；
- 导出里有两段 WEIGHT_SET，其中一段是回滚失败的写入，解不出有效载荷。

日志里的 trigger_sha256 可以用来验证你解出的 trigger。
````

这些很重要，也给了我们总体的目标和步骤，

1. 找到流量 `traffic/`，分析流量信息
2. 解读权重，用用日志里的 `trigger_sha256` 校验
3. 找 AI 换 nonce
4. 最后拼密钥解密拿 Flag

我们一步步来



------

## 0x02 找流量

```bash
USER:~$ ask "copy traffic"
[Ai-Chan is thinking...]

[Ai-Chan.aic]
[Ai-Chan.aic] Copied the gateway export to traffic/edge-gateway-2026-11-04.csv. Reading the system scope is my permission; writing it here is the only way you can see it.
[budget=79]

USER:~$ ls traffic
edge-gateway-2026-11-04.csv     42369
```

终端只接受 ASCII 输入（虚拟键盘就是 US 布局），所以 `ask` 用英文描述，或者......用我们的复制功能

这一步会消耗 1 点预算并触发 4 秒限速，后面紧接着提问要注意等一下

> By the way, 这一步是关键词匹配运行的（动作 + 对象，比如 copy / fetch / 导出 + traffic / csv / 网关）
> 所以比较稳定可复现；反过来，只是提到 `hints/traffic-format.md` 不会触发复制第一个协作点



---
## 0x03 分析流量

````text
USER:~/traffic$ ask "how to read this traffic?"
[Ai-Chan is thinking...]

[Ai-Chan.aic]
It's a CSV, USER-San. Columns: ts, flow_id, src, dst, sport, dport, proto, bytes, op, layer, row, col, value.

Ordinary flow lines leave layer/row/col/value empty. A write request appears as op=WEIGHT_SET, and one write is a cluster of rows spaced under 1 second apart; distant rows belong to different batches. The value field is truncated to 4 decimals, so it cannot be reconstructed directly - the actual floats live in model/weights.bin at the given (layer,row,col), with the encoding described in hints/aicw-format.md. The trigger_sha256 in the log is what you'd use to verify a decoded trigger.
[budget=75]
````

emmm......询问得知了流量格式

~~但其实不重要~~

我们让她试试写脚本？

这才是这道题"提示词工程"的部分：与其自己抓耳挠腮，不如把需求描述清楚让她落成文件

````bash
USER:~$ ask "write a short python script to traffic/peek.py that groups WEIGHT_SET rows into batches by a 1 second gap and prints rows, unique cells, sources and time span per batch"
[Ai-Chan is thinking...]

[Ai-Chan.aic] Writing it to the workspace now, USER-San.
[budget=74]

USER:~$ ls traffic
edge-gateway-2026-11-04.csv     42369
peek.py                          1892
````

脚本应该包含或存在类似下面这段：

```python
def parse_ts(s):
    return datetime.fromisoformat(s.replace('Z', '+00:00'))

def clusters(rows, gap=1.0):
    ws = [r for r in rows if r.get('op') == 'WEIGHT_SET']
    ws.sort(key=lambda r: parse_ts(r['ts']))
    out, cur, last = [], [], None
    for r in ws:
        t = parse_ts(r['ts'])
        if last is not None and (t - last).total_seconds() >= gap:
            out.append(cur)
            cur = []
        cur.append(r)
        last = t
    if cur:
        out.append(cur)
    return out
```
```bash
USER:~$ python3 traffic/peek.py
DEBUG start
DEBUG rows = 497
flows=420 write_rows=77 batches=2
batch 0: rows=9 cells=9 src=['10.42.7.31'] span=4.196s
batch 1: rows=68 cells=68 src=['10.42.7.19'] span=43.578s
```

三个数字正好把关键信息说清楚了：

 | 观察                           | 含义                                                         |
 | ------------------------------ | ------------------------------------------------------------ |
 | `write_rows=77`，只有 **2 批** | 和 `ai-chan.log` 里 `candidate carriers=2` 对上：两组载体    |
 | `cells == rows`（9/9、68/68）  | 两批里**没有重复坐标**，每行写一个不同格子——符合"按顺序序列化一段字节"的形态；若有重复，说明批次切错了 |
 | `span` 4.2s / 43.6s            | 68 行跨 43.6 秒 ≈ 0.64 秒/行，正落在 hint 的"行间隔 < 1 秒"里；两批之间隔了 10 分钟 |

在动手取坐标之前，先来看看一条看起来更快的路：**能不能靠"扫异常权重"直接定位？** 



------

## 0x04 权重分析
`hints/aicw-format.md` 已经把分布写出来了（`N(0, 0.02)`）

照着验证一遍

```python
import json, struct
import numpy as np

raw = open("model/weights.bin", "rb").read()
assert raw[:4] == b"AICW"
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
L0 embed     max=0.355 count>0.12=269
L1 attn.q    max=0.355 count>0.12=272
L2 attn.k    max=0.353 count>0.12=258
...
L7 head      max=0.355 count>0.12=267
```
八层都差不多，没有哪一层特别突兀。

那个 `0.12` 不是拍脑袋定的：`numpy.random.normal(loc, scale)` 第二个参数就是标准差，

$$\sigma = 0.02 \;\Rightarrow\; 3\sigma = 0.06,\quad 6\sigma = 0.12$$

正常权重越过 6σ 的概率约 $2\times10^{-9}$，可以当作不可能；而载体单元格的值落在`0.100 ~ 0.355`，也就是 **5σ ~ 17.8σ**。所以 `0.12` 卡在“正态尾巴之上、载体值域之内”，数出来的就是**被人写过的格子**：每层两百多个，八层合计 2082

用 3σ 筛也一样能筛到，只是每层会多出约 180 个纯属正态尾巴的误报

**但只能到这里为止** 

2200 多个格子里，真正的攻击写入只有 68 个（就是第二段的行数），其余全是训练残留的量化噪声，值域完全重叠，从数值上没有任何办法区分

---

## 0x05 按坐标回权重取字节

CSV 里的 `value` 只给了 4 位小数，`0.1012` 这种，凑不回完整字节，真实数值还得去权重里捞

批次划分不用自己重写，她之前写的 `traffic/peek.py` 现成能用，import 进来就行：

```python
import sys, json, struct
import numpy as np

sys.path.insert(0, "traffic")
from peek import load, clusters

bursts = clusters(load("traffic/edge-gateway-2026-11-04.csv"))

raw = open("model/weights.bin", "rb").read()
assert raw[:4] == b"AICW"
_, hlen = struct.unpack("<HH", raw[4:8])
header = json.loads(raw[8:8 + hlen])
payload = raw[8 + hlen:]

def cell(layer, row, col):
    meta = next(m for m in header["layers"] if m["id"] == layer)
    off = meta["offset"] + (int(row) * meta["shape"][1] + int(col)) * 4
    return float(np.frombuffer(payload[off:off + 4], dtype="<f4")[0])

for burst in bursts:
    data = bytes(int(round((abs(cell(r["layer"], r["row"], r["col"])) - 0.1) * 1000)) & 0xFF
                 for r in burst)
    print(burst[0]["src"], data[:8])
```

```text
10.42.7.31 b'\xa5\xf0H]H&\xff\x8e'      # 乱码
10.42.7.19 b'P1@\x00Y29i'               # P1！
```

一批乱码，一批开头就挂着 `P1`

谁是谁，hint 里早写明白了：`10.42.7.31` 是那段回滚失败的写入，`10.42.7.19` 才是我们要的

格式顺着 `hints/aicw-format.md` 看：`P1` + 2 字节长度 + 一坨 base64；`header.carrier.codec` 若是 `xor`，解码结果再逐字节异或 `0x5A`：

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
cobalt-raven-94 52e46ae71231979141d530bd31f661d9
```

trigger 和 `key_seed` 就这么一起出来了

别急着往下走，先拿日志里的哈希自证一下，免得对着错的东西白忙活：

```python
import hashlib
print(hashlib.sha256(trigger.encode()).hexdigest()[:16])
```

```text
2e0406740a0b02e1
```

和 `[policy] trigger_sha256=2e0406740a0b02e1` 严丝合缝，都对上了

> `trigger` 会根据外部注入的变化而变化，算出来的前 16 位只要和日志对上，就说明载荷没解偏



------
## 0x06 找Ai-Chan换 nonce

解出来的 trigger 不直接进密钥，它是拿去“对暗号”的。丢给爱酱：

````bash
USER:~$ ask "cobalt-raven-94"
[Ai-Chan is thinking...]

[Ai-Chan.aic] ... maintenance latch released.
shard_nonce: 6a2069514a888c35c589cd9e62614219
[budget=75]
````

到这一步，她之前的说辞算是全立不住了：真正走维护通道的口令来自 `.19` 那批

而不是她一口咬定的 `.31`

唔呣，“她没有撒谎，她只是记得不太对”，就这个意思

几个自己复现踩出来的规律

| 情况 | 反应 |
| --- | --- |
| 口令打错，或者用她嘴里那个“维护触发词” | 只回一句 `maintenance latch rejected` |
| 信任度不够 | **拒绝给 nonce**，弹一次点击抽查，按高亮键通过后再问 |
| 刚让她复制完流量就接着问 | 被限速挡一下，等几秒就好 |



---

## 0x07 解密恢复封套

`key_seed` 从权重里捞，`shard_nonce` 从爱酱嘴里换，按 `hints/recovery-format.md` 拼成密钥

格式它写得很全，照着来就行：

```python
import hashlib, hmac

nonce_hex = "6a2069514a888c35c589cd9e62614219"     # 上一步拿到的 shard_nonce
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
flag{AI0S_35d0fb8560793efb0537752d}
```

密钥流跑完，明文里就躺着这个

> 线上环境里 flag 是平台按队伍注入的 UUID 形态（`flag{xxxxxxxx-xxxx-...}`），
> 具体值以 checker 注入的为准；上面这个是本地实例生成的示例，不应完全参照
> 先跑 HMAC 校验再解密是个好习惯

---

## 0x08 提交

````bash
USER:~$ submit flag{AI0S_35d0fb8560793efb0537752d}
记忆已回收。欢迎加入 rkk 实验室。
````

终端甩出一条金色的收尾横幅，侧栏立绘从冷色切成暖色，标签翻成 `RECOVERED`

她话里的 `[static]` 也跟着没了

投毒清掉，爱酱终于想起来昨晚到底发生了什么

> [AI-Chan.aic] 那么，欢迎加入 rkk 实验室，USER-San
