# Tree 构建说明

## 1. Docker 镜像构建

### 构建环境

- 基础镜像：`debian:bookworm-slim`
- 基础镜像 Digest：`sha256:734a72b3d6142a71993b4bc580ca01d8ca687f77a2c422d96a961d3376b179bc`
- GCC：12.2.0-14+deb12u1
- G++：4:12.2.0-3
- libstdc++-12-dev：12.2.0-14+deb12u1
- libstdc++6：12.2.0-14+deb12u1
- libc6：2.36-9+deb12u14
- socat：1.7.4.4-2

Dockerfile 采用多阶段构建。第一阶段编译 C++ 评测程序，第二阶段安装运行时依赖，并通过 socat 提供 TCP 交互服务。

基础镜像通过 Digest 固定，直接依赖的软件包版本在 Dockerfile 中指定。

### 构建指令

在题目根目录执行：

```sh
docker build -f source/Dockerfile -t adctf-tree:v1 ./source
```

### 本地测试

运行容器：

```sh
docker run -d \
  --name tree-test \
  -e 'FLAG=flag{test}' \
  -p 127.0.0.1:1337:1337 \
  --memory 512m \
  --cpus 0.5 \
  --pids-limit 128 \
  --read-only \
  --tmpfs /tmp:rw,nosuid,nodev,size=16m \
  --cap-drop ALL \
  --security-opt no-new-privileges \
  adctf-tree:v1
```

连接交互程序：

```sh
nc 127.0.0.1 1337
```

查看容器日志：

```sh
docker logs tree-test
```

停止并删除测试容器：

```sh
docker rm -f tree-test
```

### 镜像导出

```sh
docker save -o adctf-tree-v1.tar adctf-tree:v1
```

导出的镜像可上传至比赛平台的镜像仓库。

### 运行环境说明

- 容器内部监听端口：`1337/TCP`
- 应用层协议：Raw TCP
- 服务入口：`socat`
- 评测程序：`/app/main`
- 私有测试数据：`/app/01.in`
- 运行用户：`ctf`（UID 10001）
- 必需环境变量：`FLAG`

每次 TCP 连接由 socat 启动一个独立的评测进程，执行：

```sh
/app/main /app/01.in
```

评测程序通过标准输入和标准输出与客户端交互。程序启动时会校验环境变量 `FLAG`，所有测试用例通过后输出 `FLAG`。

正式部署时，`FLAG` 由 ret2shell 的 Checker 脚本通过 `environ()` 生成并注入容器。

`01.in` 包含隐藏测试数据，不应公开。
