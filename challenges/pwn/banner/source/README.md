# banner 构建说明

## 1. Docker 镜像构建

### 构建指令

```bash
docker build -f source/Dockerfile -t adctf2026/pwn-banner .
```

构建上下文为题目根目录：`source/` 提供源码，`attachments/banner` 提供构建产物。

## 2. banner 构建

### 构建环境

- 操作系统内核及架构: Linux x86_64 (Ubuntu 24.04)
- GCC: gcc (Ubuntu 13.3.0-6ubuntu2~24.04.1) 13.3.0

### 构建指令

```bash
gcc -o banner banner.c \
    -no-pie -fno-stack-protector -O0 \
    -fcf-protection=none -Wno-format-security
```

构建产物放在 `attachments/banner`，由 Git LFS 管理，供选手下载与镜像构建使用。
