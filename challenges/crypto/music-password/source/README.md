# 音乐密码 - 构建说明

本题为纯 Python 脚本生成密文，无 Docker 环境、无第三方依赖，仅使用标准库。

## 构建环境

- 操作系统内核及架构: `Microsoft Windows [版本 10.0.26200.9974]`
- 语言版本: `Python 3.14.0`

## 构建指令

```bash
python -X utf8 encrypt.py
```

> `-X utf8` 用于强制 UTF-8 输出，避免 Windows 控制台默认 GBK 编码无法打印音符符号。

运行后输出的音符密文应与题目描述 `README.md` 中的密文逐字符一致，即可验证可重现构建。
