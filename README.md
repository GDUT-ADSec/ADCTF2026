# ADCTF2026

本仓库存放了广东工业大学网络安全大赛暨 ADCTF2026 的题目源码和官方/选手 Writeup

> [!warning]
> **本次比赛题目源码对应仓库/文件夹有许可证声明的，可在许可证许可范围内进行合理使用；无许可证声明的，不可用于商业比赛，出题人保留一切权利**

## 目录结构

```plain
├── challenges                    # 题目
│   └── reverse                   # 方向
│       └── example               # 题目名称
│           ├── source            # 源代码
│           │   └── README.md     # 构建指引
│           ├── writeup           # 官方题解
│           │   ├── images        # 图片
│           │   └── README.md     # Writeup 文档
│           ├── attachments       # 附件
│           └── README.md         # 题目描述
├── writeup                       # 选手 Writeup
│   └── foobar                    # 选手名称
│       ├── images                # 图片
│       └── README.md             # Writeup 文档
├── CONTRIBUTING.md               # 贡献指南
└── README.md                     # 描述文件
```

## 题目

### AI

| 题目名称      | 题目难度 | 题目仓库链接                                                | 出题人       |
| ------------- | -------- | ----------------------------------------------------------- | ------------ |
| 让我看看你的 MCP |  Expert  | [Link](challenges/ai/mcp-tester) | Luminoria |
| playWithAiChan | Hard | [Link](challenges/ai/play-with-ai-chan) | Kawasakikidou |
| Artificial Idiot | Normal | [Link](challenges/ai/artificial-idiot) | Luminoria |


### Crypto

| 题目名称      | 题目难度 | 题目仓库链接                                                | 出题人       |
| ------------- | -------- | ----------------------------------------------------------- | ------------ |
| ecc-rsa | Easy | [Link](challenges/crypto/ecc-rsa) | Stellars |
| wiener | Expert | [Link](challenges/crypto/wiener) | Stellars |
| related | Easy | [Link](challenges/crypto/related) | Stellars |
| rabin |  Normal  | [Link](challenges/crypto/rabin) | Stellars |
| 音乐密码      | Normal   | [Link](challenges/crypto/music-password) | lyuhui115    |

### Misc

| 题目名称      | 题目难度 | 题目仓库链接                                                | 出题人       |
| ------------- | -------- | ----------------------------------------------------------- | ------------ |
| f0ur1erTr@n5 | Hard | [Link](challenges/misc/fourler-trans) | Kawasakikidou |
| 膨胀的黑洞 | Easy | [Link](challenges/misc/expanding-blackhole) | Luminoria |
| Click the Circles Again | Hard | [Link](challenges/misc/click-the-circles-again) | Luminoria |
| Refresh Shortcut | Easy | [Link](challenges/misc/refresh-shortcut) | Luminoria |
| Automatic Cafe | Easy | [Link](challenges/misc/automatic-cafe) | Luminoria |
| Tree | Hard | [Link](challenges/misc/tree) | lin |
| DNSMaster | Master | [Link](challenges/misc/dnsmaster) | Luminoria |

### OSINT

| 题目名称      | 题目难度 | 题目仓库链接                                                | 出题人       |
| ------------- | -------- | ----------------------------------------------------------- | ------------ |
| 盒一位丶暗恋の物语 | Hard | [Link](challenges/osint/hyw) | xihale |


### PWN

| 题目名称      | 题目难度 | 题目仓库链接                                                | 出题人       |
| ------------- | -------- | ----------------------------------------------------------- | ------------ |
| ghost | Expert | [Link](challenges/pwn/ghost) | LAD |
| draft | Hard | [Link](challenges/pwn/draft) | LAD |
| banner | Normal | [Link](challenges/pwn/banner) | LAD |
| bastion | Normal | [Link](challenges/pwn/bastion) | LAD |
| plugin | Easy | [Link](challenges/pwn/plugin) | LAD |
| badge | Easy | [Link](challenges/pwn/badge) | LAD |

### Reverse

| 题目名称      | 题目难度 | 题目仓库链接                                                | 出题人       |
| ------------- | -------- | ----------------------------------------------------------- | ------------ |
| Snake50000 | Hard | [Link](challenges/reverse/snake50000) | lyuhui115 |
| Uni_Fibonacci | Hard | [Link](challenges/reverse/uni-fibonacci) | dayDReam-10 |
| dev1ceProblem #1 | Normal | [Link](challenges/reverse/dev1ce-problem) | Kawasakikidou |
| dev1ceProblem #2 | Master | [Link](challenges/reverse/dev1ce-problem) | Kawasakikidou |
| LinuxPDF | Hard | [Link](challenges/reverse/linuxpdf) | dayDReam-10 |
| reCheckIn | Easy | [Link](challenges/reverse/re-check-in) | Kawasakikidou |

### Web

| 题目名称 | 题目难度 | 题目仓库链接                | 出题人   |
| -------- | -------- | --------------------------- | -------- |
| login    | Hard     | [Link](challenges/web/login) | 华南虎王 |
| 雪峰老师，我还记得你 | Easy | [Link](challenges/web/still-memorized-xuefeng/) | 华闰闰闰 |
| 天空岛的监测终端 | Expert | [Link](./challenges/web/hack-in-celestia) | Luminoria |
| lover    | Normal   | [Link](challenges/web/lover) | 华南虎王 |
| Coin Exchange | Master | [Link](challenges/web/coin-exchange) | Ron |
| safe_php | Normal | [Link](challenge/web/safe-php) | 华南虎王 |

### 签到

| 题目名称 | 题目难度 | 题目仓库链接 | 出题人 |
| -------- | -------- | ------------ | ------ |
| 账号绑定 | Easy | [Link](challenges/signin/binding-account)     | Luminoria |
| 知识问答 | Easy | [Link](challenges/signin/test-your-knowledge/) | Kesazake |
| 签到 | Easy | [Link](challenges/signin/hello-adctf2026/) | Kesazake |

### 如何使用

#### 安装 Git LFS

此仓库已启用 Git LFS 功能，因此需要根据指引安装 [Git LFS](https://git-lfs.com/) 以确保正常工作。

#### 仓库克隆

克隆本仓库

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
$ docker run --name <your_container_name_here> -e "FLAG=<your_flag_here>" -P --rm -it <your_image_tag_here>
```

运行容器后可通过以下指令查看端口映射信息

```bash
$ docker container port <your_container_name_here>
```

## Writeup

我们鼓励选手将自己的 Writeup 共享到本仓库，贡献流程请参见 [贡献指南](CONTRIBUTING.md)。
