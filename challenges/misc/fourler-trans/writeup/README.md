# f0ur1erTr@n5 Writeup

## 0x00 题目描述

附件：`capture.wav`

> RKK 实验室有一段上个世纪七十年代卫星下行录音的数字化拷贝。这段 40 秒的捕获经过下变频，带有环境噪声和频偏。
> 邪恶rk：如果你能复原这段音频，那么加入 RKK 实验室......也不是不行？哼，才不是看中你了呢！
> 哦对了，接收机的日志缺了一页，现在只能靠这段录音本身了。
> flag由两段短语组成，字母应全部大写，提交时请手动在两者之间添加 `-` 并补上 `flag{}`




## 0x01 观察

先看文件本身：

```bash
# 采样频率       48000 Hz
# 频道           1（单声道）
# 时长          00:00:40.00
# 音频采样大小   16 位
```

并不是很有意义的数据呢~



再用 Audacity画频谱：

![频谱图](./images/photo0.jpg)

1、11–13 kHz 有一根强载波，左右各有边带；

2、在距离主载波更近的对称位置也存在微弱的次级弱边带（~10 kHz 与 ~14.5 kHz）的轨迹

这是典型的 **AM** 信号，载波约 12.2 kHz（标称 12 kHz，+200 Hz 频偏，更精确地说，尖峰在12203Hz）


---

## 0x02 AM 解调

AM 信号：

```text
s(t) = (1 + 0.8·m(t))·cos(2π·12200·t) + n(t)
```

其中 `m(t)` 是目标音频，`n(t)` 是噪声。解调步骤：

1. 带通 **7–17 kHz**：同时保留载波和下边带（7.6 kHz）/上边带（16.8 kHz）
2. Hilbert 包络或 `abs()` + 低通
3. 低通 **6 kHz**，保留 4.6 kHz 服务信道
4. 重采样到 **22.05 kHz**（目标音频采样率）
5. 去直流、归一化

脚本如下：

```python
import numpy as np
import soundfile as sf
from scipy.signal import butter, sosfiltfilt, hilbert, resample_poly

s, sr = sf.read("capture.wav", dtype="float32")
if s.ndim > 1:
    s = s.mean(axis=1)

# 1. 带通，保留载波和两个边带
sos = butter(4, [7000, 17000], btype="bandpass", fs=sr, output="sos")
b = sosfiltfilt(sos, s)

# 2. 包络
env = np.abs(hilbert(b))

# 3. 低通到 6 kHz
sos = butter(4, 6000, btype="lowpass", fs=sr, output="sos")
a = sosfiltfilt(sos, env)

# 4. 48 kHz -> 22.05 kHz
a = resample_poly(a, 147, 320)

# 5. 去直流、归一化
a = a - np.mean(a)
a = a / np.max(np.abs(a))

# 6. 写出 WAV，便于在 Audacity 中查看
sf.write("recovered.wav", a, 22050, subtype="PCM_16")
```

此时 `a` 就是恢复出来的 40 秒音频，`recovered.wav` 可以直接拖入 Audacity；切换到频谱视图即可看到 4.6 kHz 的 Morse 信号

`a` 是 22050 Hz、单声道、浮点归一化后的音频波形数组（`numpy.ndarray`），长度约 40 秒（含尾部静音）



**Audacity** 也可以辅助解调。打开 Audacity，找到这个地方：

![image-20261108223950425](./images/audacity.png)

在**Nyquist Prompt**输入：

````bash
(lp (s-abs (hp (lp *track* 17000) 7000)) 6000)
````

可以得到目标结果如下

![recovered spectrogram](./images/solve_spectrogram.png)

> 解调参数并不唯一，也可以先abs，不过嘛......步骤基本上就是这样

---

## 0x03 解Morse码

在 **4.5–4.7 kHz** 能看到一条断续的横线，位置在音乐上方、原曲弱能量区。放大后就是 Morse：

- 点：约 60 ms
- 划：约 180 ms
- 字符间隔约 180 ms
- 词间隔约 420 ms

手解可以得到：

```text
DFH1 7R4NSF0RM1NG
```

整段 Morse 每 13 s 重复一遍，共 3 遍

最后记得一定要按照描述补全flag：

```text
flag{DFH1-7R4NSF0RM1NG}
```
