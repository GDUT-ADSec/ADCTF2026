# ADCTF 2026 贡献指南

## 提交（Commit）消息格式约定

提交消息格式需符合 [约定式提交 1.0.0](https://www.conventionalcommits.org/zh-hans/v1.0.0/) 格式要求。

提交消息的描述、正文及脚注建议使用 zh-cmn-Hans（简体中文 - 普通话）。

新增题目时，类型为 `feat`，范围应为对应题目的类别，描述内容为「新增题目 【题目名称】」。

如新增 Reverse 方向题目 `example` 时，提交消息应为:

```plain
feat(reverse): 新增题目 example
```

当题目已存在时，进行对题目的一系列修改，范围应为对应题目的类别和题目名称所组成的标识符。

如修复 Reverse 方向的 `example` 题目的「内存泄漏」问题时，提交消息应为:

```plain
fix(reverse/example): 修复内存泄漏问题
```

新增选手 Writeup 时，类型为 `feat`，范围应为 `writeup`，描述内容为「新增 【选手 ID】 的 Writeup」。

如新增选手 `foobar` 的 Writeup 时，提交消息应为:

```plain
feat(writeup): 新增 foobar 的 Writeup
```

当选手 Writeup 已存在时，进行对 Writeup 的一系列修改，范围应为 writeup 和选手 ID 所组成的标识符，如果修改内容涉及到具体题目，请在描述内容中使用上述的题目范围表示方式来指代对应题目。

如修复选手 `foobar` 的 Reverse 方向 `example` 题目的「脚本内存偏移量错误」问题时，提交消息应为:

```plain
fix(writeup/foobar): 修复 reverse/example 脚本内存偏移量错误问题
```

## 贡献流程

请自行 Fork 本仓库，在自己的命名空间内完成操作。

请贡献者根据 [README](README.md) 中 *目录结构* 规范组织目录结构。

出题者在题目可进行验证时或参赛者完成 Writeup 编写时，请在本仓库提出相应的 Pull Request。发起 Pull Request 之前，请将自己出的题目的相关信息填入出题群内群公告的飞书文档。

出题者应指派至少一名验题人来完成验题操作，并在模板相应地方通过 `@` 提及相应验题人，同时也应当在 Pull Request 的 Assignees 项中指定相应验题人。

Pull Request 标题需符合上述提交消息格式约定要求，根据预设的 GitHub Pull Requests 模板进行填写。

在 Pull Request 模板中所提及的所有事项完成时方可合并，合并时请通过 Squash 方式合并，提交主题与 Pull Request 标题一致，并附加上 Pull Request ID。

## 题目提交规范

对于每个题目，应当在相应方向的文件夹内新建以题目名称为文件夹名的文件夹，采用小写连字符连接，例如对于 Misc 方向题目 `Hello World`，应当在 `challenges/misc` 文件夹内创建一个名为 `hello-world` 的文件夹，并按照以下要求布局:

针对于依赖请做好版本锁定操作，针对于 Docker 镜像应当使用 Digest 锁定版本，以确保环境可重现性。

若题目中会产生可重现构建附件（即从源代码中可构建出来的产物附件），应当在 `source` 目录下通过 `README.md` 描述可重现构建过程，并在 Pull Request 中上传编译后的产物附件。

若题目中存在不可重现构建的附件，则应当将附件放置于 `attachments` 目录下。

此仓库已针对 `attachments` 目录启用 Git LFS 功能以便进行管理，因此需要根据指引安装 [Git LFS](https://git-lfs.com/) 以确保正常工作。

> [!tip]
>
> 下面仅对题目相关文件做出要求，如果你有 `.gitignore` 之类的文件，请根据自己实际需求放置
>
> **对于所有提交进入仓库的文件，请使用 ASCII 字符作为文件名，严禁使用非 ASCII 字符**

- `source`: 题目源码文件夹
- `writeup`: 题目的 Writeup，如果 Writeup 需要附图，则应当在此文件夹内创建名为 `images` 的文件夹用于存放
- `attachments`: 题目的不可重现构建附件
- `README.md`: 题目的描述

一个比较好的实践例子如下:

```
ADCTF2026/
└── challenges/
    └── misc/
        └── hello-world/
            ├── source/
            │   ├── source.py
            │   ├── Dockerfile
            │   ├── README.md
            │   └── ...
            ├── writeup/
            │   ├── images/
            │   │   ├── image1.png
            │   │   └── ...
            │   └── README.md
            ├── attachments
            │   └── capture.pcap
            └── README.md
```

除此之外，如果你有更多的其他附加信息，请在 `writeup` 文档里面写入。

提交题目时请同步更新根目录的 `README.md` 文档。

## 题目描述规范

对于题目的描述，应当放置在对应题目文件夹的 `README.md` 中，按照以下格式书写:

```markdown
# Challenge Name

challenge description

> 难度: <difficulty>

> 出题人: <your_id_here>
```

对于上文提到的 `Hello World` 题目作为例子，其 README 应当写作:

```markdown
# Hello World

Say Hello to the World!

> 难度: Easy

> 出题人: Luminoria
```

难度的取值应当在 `Easy` / `Normal` / `Hard` / `Expert` / `Master` 之中选择。

## 题目构建描述规范

```markdown
## 1. Docker 镜像构建

### 构建指令

...

## 2. Foobar 构建

### 构建环境

- 操作系统内核及架构: <!-- POSIX 兼容系统请贴出 `uname -srm` 运行结果，Windows 系统请贴出 `cmd /c ver` 运行结果 -->
- 语言版本: <!-- 参见下文 “获取工具链版本”一节，若有多个语言应全部标注 -->
- 包管理器及构建工具版本: <!-- 参见下文 “获取工具链版本”一节，若有多个语言应全部标注 -->

### 构建指令

...
```

### 获取工具链版本

#### 语言

- Python: `python --version`
- GCC: `gcc --version | head -n 1`
- LLVM/Clang: `clang --version`
- Node: `node --version`
- Java: `java --version`
- Rust: `rustc --version`
- Zig: `zig version`
- PHP: `php --version`
- ...

#### 包管理器及构建工具

- CMake: `cmake --version`
- GNU Make: `make --version`
- Just: `just --version`
- Ninja: `ninja --version`
- uv: `uv self version`
- pdm: `pdm --version`
- pip: `pip --version`
- poetry: `poetry --version`
- npm: `npm --version`
- pnpm: `pnpm --version`
- yarn: `yarn --version`
- ...

## 题解提交规范

非常感谢你愿意将题解公开给大家学习，对于题解的提交，我们具有以下要求:

对于每一位选手的题解，请在 `writeup` 文件夹内新建一个与自己的用户名相同的文件夹，且对于字母应当使用小写，将自己的题解内容写入此文件夹的 `README.md` 文件中，如果有附图需求，请在此文件夹下新建名为 `images` 的文件夹用于存放。

例如对于选手 `@Luminoria` 的题解，我们应当按照以下操作进行编排:

- 在 writeup 目录中新建一个文件夹，名字为 `luminoria`
- 在 `writeup/luminoria` 中，新建文件 `README.md`，并将题解内容写入
- 图片放入 `writeup/luminoria/images` 文件夹内，并在 `README.md` 中使用 `./images/<path_to_file>` 进行引用
