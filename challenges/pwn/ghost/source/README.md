# ghost 构建说明

## 1. Docker 镜像构建

### 构建指令

```bash
docker build -f source/Dockerfile -t adctf2026/pwn-ghost .
```

构建上下文为题目根目录：`source/` 提供源码，`attachments/` 提供固定 libc 和构建产物。

## 2. ghost 构建

### 构建环境

- 操作系统内核及架构: Linux x86_64 (Ubuntu 24.04)
- GCC: gcc (Ubuntu 13.3.0-6ubuntu2~24.04.1) 13.3.0

### 构建指令

```bash
cp ../attachments/libc.so.6 ../attachments/ld-linux-x86-64.so.2 .

gcc -o ghost ghost.c \
    -fPIE -pie -Wl,-z,relro,-z,now \
    -fno-stack-protector -O0 -s -fcf-protection=none

patchelf --set-interpreter ./ld-linux-x86-64.so.2 \
         --set-rpath . ./ghost
```

构建产物 `ghost` 放在 `attachments/ghost`，和固定 libc 一起由 Git LFS 管理，供选手下载；镜像直接使用该产物，保证与选手拿到的文件一致。
