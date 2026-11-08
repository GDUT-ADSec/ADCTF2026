# 构建与验证

本目录为题目源码，以下命令均在本目录（`source/`）执行。

## 构建环境

- 操作系统内核及架构: `Windows 10.0.26200.0` (amd64)
- 语言版本: `Python 3.14.3`
- 包管理器及构建工具版本: `pip 25.3`
- Python 依赖: `numpy 2.4.4`, `scipy 1.18.1`, `soundfile 0.13.1`, `matplotlib 3.11.1`

## 文件

| 路径 | 说明 |
|---|---|
| `Dongfanghong-1.ogg` | 源素材（Vorbis / mono / 22050 Hz） |
| `build.py` | 生成目标段、4.6 kHz Morse 水印、AM 捕获 |
| `solve.py` | 参考解：AM 解调 → 窄带滤波 → Morse 解码 |
| `verify.py` | 端到端检查 + 泄题检查 |
| `dsp.py` | 滤波、Morse、解调公共函数 |
| `requirements.txt` | Python 依赖版本锁定 |
| `vendor/soundfile_pkg` | Windows x64 的 `soundfile`/`libsndfile` 依赖（含第三方许可证） |
| `dist/capture.wav` | 构建产物（40 s / 48 kHz / 16-bit，约 3.84 MB） |
| `build/` | 目标 OGG/WAV、频谱图、manifest、报告（不发布） |

## 依赖

```bash
pip install -r requirements.txt
```

需要 `numpy`、`scipy`、`soundfile`、`matplotlib`。仓库内 `vendor/soundfile_pkg` 自带 Windows x64 的 `soundfile`/`libsndfile`，脚本会优先使用它；Linux/macOS 请安装依赖，或先把源文件转成 WAV 再用 `--source source.wav`。

`Dongfanghong-1.ogg` 为公有领域历史音频素材。

## 构建

```bash
python build.py
```

默认参数：

- 0–19.833 s 小节重复两遍，目标 39.666 s；
- Morse `DFH1 7R4NSF0RM1NG`，4.6 kHz，20 WPM，3 遍；
- AM 载波 12.2 kHz，调制指数 0.8；
- 宽带 SNR 20 dB，慢衰落 ±20%；
- 输出 `dist/capture.wav`、`build/target_segment.ogg`、`build/spectrogram_*.png`、`build/manifest.json`。



可调参数：

```bash
python build.py --amp 0.2 --snr 20
```

`--amp` 是 4.6 kHz 水印相对目标音频的幅度；`--snr` 是 AM 捕获的宽带信噪比。

## 解题

```bash
python solve.py dist/capture.wav
python solve.py dist/capture.wav --plot build/solve_spectrogram.png
```

输出：

```text
decoded: 'DFH1 7R4NSF0RM1NG DFH1 7R4NSF0RM1NG DFH1 7R4NSF0RM1NG'
flag:    flag{DFH1-7R4NSF0RM1NG}
```

## 验证

```bash
python verify.py
```

## 交付

`dist/capture.wav` 可由源码重建。发布时将其复制为 `../attachments/capture.wav` 并提交；`build/` 与 `dist/` 已在 `.gitignore` 中忽略。

## Flag

```text
flag{DFH1-7R4NSF0RM1NG}
```
