# ADCTF2026

本仓库存放了广东工业大学网络安全大赛暨 ADCTF2026 的题目源码和官方/选手 Writeup

> [!warning]
> **本次比赛题目源码对应仓库/文件夹有许可证声明的，可在许可证许可范围内进行合理使用；无许可证声明的，不可用于商业比赛，出题人保留一切权利**

## 目录结构

```plain
├── challenges            # 题目
│   └── reverse           # 方向
│       └── example       # 题目名称
│           ├── source    # 题目源代码
│           ├── writeup   # 题目题解
│           └── README.md # 题目描述
├── writeup               # 选手 Writeup
│   └── foobar            # 选手名称
│       ├── images        # 图片
│       └── README.md     # Writeup 文档
├── CONTRIBUTING.md       # 贡献指南
└── README.md             # 描述文件
```

## 题目

### AI

| 题目名称         | 题目难度 | 题目仓库链接                    | 出题人    |
| ---------------- | -------- | ------------------------------- | --------- |
| 让我看看你的 MCP | Expert   | [Link](challenges/ai/mcp-tester) | Luminoria |

### Crypto

| 题目名称 | 题目难度 | 题目仓库链接 | 出题人 |
| -------- | -------- | ------------ | ------ |
|          |          | [Link](#)     |        |

### Forensics

| 题目名称 | 题目难度 | 题目仓库链接 | 出题人 |
| -------- | -------- | ------------ | ------ |
|          |          | [Link](#)     |        |

### Misc

| 题目名称 | 题目难度 | 题目仓库链接 | 出题人 |
| -------- | -------- | ------------ | ------ |
|          |          | [Link](#)     |        |

### OSINT

| 题目名称 | 题目难度 | 题目仓库链接 | 出题人 |
| -------- | -------- | ------------ | ------ |
|          |          | [Link](#)     |        |

### PPC

| 题目名称 | 题目难度 | 题目仓库链接 | 出题人 |
| -------- | -------- | ------------ | ------ |
|          |          | [Link](#)     |        |

### PWN

| 题目名称 | 题目难度 | 题目仓库链接 | 出题人 |
| -------- | -------- | ------------ | ------ |
|          |          | [Link](#)     |        |

### Reverse

| 题目名称 | 题目难度 | 题目仓库链接 | 出题人 |
| -------- | -------- | ------------ | ------ |
|          |          | [Link](#)     |        |

### Web

| 题目名称 | 题目难度 | 题目仓库链接                | 出题人   |
| -------- | -------- | --------------------------- | -------- |
| lover    | Normal   | [Link](challenges/web/lover) | 华南虎王 |
|          |          |                             |          |

### 如何使用

#### 仓库克隆

首先先克隆本仓库

```bash
$ git clone --recursive https://github.com/GDUT-ADSec/ADCTF2026.git
```

#### Docker 镜像构建及运行

对于使用了 Docker 容器的题目，你需要先构建 Docker 镜像，这里给出可行的命令（注意替换）

```bash
$ docker build -t <your_image_tag_here> .
```

这将从当前命令行所在目录开始构建镜像

随后通过以下指令运行 Docker 容器（注意替换）

```bash
$ docker run --name <your_container_name_here> -e "A1CTF_FLAG=<your_flag_here>" -P --rm -it <your_image_tag_here>
```

运行容器后可通过以下指令查看端口映射信息

```bash
$ docker container port <your_container_name_here>
```

## Writeup

我们鼓励选手将自己的 Writeup 共享到本仓库，贡献流程请参见 [贡献指南](CONTRIBUTING.md)。
