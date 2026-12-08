# banner 构建说明

## 1. Docker 镜像构建

### 构建指令

```bash
docker build -t adctf2026/pwn-banner .
```

镜像内使用多阶段构建，第一阶段编译 `banner`，第二阶段只保留运行所需的二进制与 socat。

## 2. banner 构建

### 构建环境

- 操作系统内核及架构: Linux x86_64 (Ubuntu 22.04)
- GCC: gcc (Ubuntu 11.4.0-1ubuntu1~22.04) 11.4.0

### 构建指令

```bash
gcc -o banner banner.c \
    -no-pie -fno-stack-protector -O0 \
    -fcf-protection=none -Wno-format-security
```

构建产物 `banner` 属于可重现构建附件，不入库，随 Pull Request 附件提供给选手。
