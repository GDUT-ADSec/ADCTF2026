# draft 构建说明

## 1. Docker 镜像构建

### 构建指令

```bash
docker build -f source/Dockerfile -t adctf2026/pwn-draft .
```

构建上下文为题目根目录：`source/` 提供源码，`attachments/` 提供固定 libc。

## 2. draft 构建

### 构建环境

- 操作系统内核及架构: Linux x86_64 (Ubuntu 22.04)
- GCC: gcc (Ubuntu 11.4.0-1ubuntu1~22.04) 11.4.0

### 构建指令

```bash
cp ../attachments/libc.so.6 ../attachments/ld-linux-x86-64.so.2 .

gcc -o draft draft.c \
    -no-pie -fno-stack-protector -O0 \
    -fcf-protection=none -Wno-stringop-overflow

patchelf --set-interpreter ./ld-linux-x86-64.so.2 \
         --set-rpath . ./draft
```

`draft` 属于可重现构建附件，不入库，随 Pull Request 附件提供给选手。
