# bastion 构建说明

## 1. Docker 镜像构建

### 构建指令

```bash
docker build -f source/Dockerfile -t adctf2026/pwn-bastion .
```

构建上下文为题目根目录：`source/` 提供源码与启动脚本，`attachments/bastion` 提供构建产物。

## 2. bastion 构建

### 构建环境

- 操作系统内核及架构: Linux x86_64 (Ubuntu 24.04)
- GCC: gcc (Ubuntu 13.3.0-6ubuntu2~24.04.1) 13.3.0

### 构建指令

```bash
cd source
./build.sh
```

`build.sh` 生成的 `source/bastion` 复制到 `attachments/bastion`，由 Git LFS 管理，供选手下载与镜像构建使用。构建时使用了 `-Wl,-z,now`，利用链依赖这一点，不要修改链接参数。
