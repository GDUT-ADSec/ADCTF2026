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

出题者在题目可进行验证时或参赛者完成 Writeup 编写时，请在本仓库提出相应的 Pull Request。

出题者应指派至少一名验题人来完成验题操作，并在模板相应地方通过 `@` 提及相应验题人，同时也应当在 Pull Request 的 Assignees 项中指定相应验题人。

Pull Request 标题需符合上述提交消息格式约定要求，根据预设的 GitHub Pull Requests 模板进行填写。

在 Pull Request 模板中所提及的所有事项完成时方可合并，合并时请通过 Squash 方式合并，提交主题与 Pull Request 标题一致，并附加上 Pull Request ID。
