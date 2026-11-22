# 部署到 Ret2Shell

## 1. 构建与推送

```bash
docker build -t aichan:2026-11-09 .
docker tag  aichan:2026-11-09 registry.example.com/ctf/aichan:2026-11-09
docker push registry.example.com/ctf/aichan:2026-11-09
docker inspect --format='{{index .RepoDigests 0}}' registry.example.com/ctf/aichan:2026-11-09
```

将输出的 `repo@sha256:...` 作为 `deploy/env.toml` 中的 `tag`，不要使用可变 tag。

镜像内已经设好：`SESSION_ROOT=/srv/sessions`、`PORT=18080`、`AIOS_SYSTEM_ROOT=/opt/aios`。
镜像支持只读根文件系统，并带有 `HEALTHCHECK`；compose 已启用 `read_only` + tmpfs，
平台只读部署时 session/spool/scratch 会自动回退到 `/dev/shm`、`/tmp`、`/var/tmp`。

## 2. env.toml

`deploy/env.toml` 是模板，把 `tag` 改成你推上去的镜像 digest（`repo@sha256:...`）即可。要点：

| 字段 | 值 | 原因 |
|---|---|---|
| `internet` | `true` | 网关要出网调用 LLM；关掉之后 `ask` 会退回到“认知链路不可用” |
| `port` | `18080` | 与镜像内监听端口一致 |
| `app_protocol` | `http` | 平台按 HTTP 探活 |
| `mem` | `1Gi` 起 | 每个会话的 `python3` 有 512 MB 上限，留余量 |
| `restricted` | `false` | 若设 true，pod 根文件系统只读，`/srv/sessions` 需要平台自带 emptyDir |

## 3. 密钥（推荐：由 checker 注入）

不要烤进镜像。checker 的 `environ()` 除 `FLAG` 外再返回 `OPENAI_API_KEY`，
平台会把它注入容器环境变量：

```bash
python scripts/make_checker.py     # 读 .env，生成 deploy/checker/aichan-uuid.rx
```

把生成的 `.rx` 传到题目的 checker 目录即可。仓库里的模板
`teamFlagGen/aichan-uuid.rx` 保持空字符串，生成物在 `deploy/checker/`（已 gitignore）。

## 3b. 备选：烤进镜像

如果平台无法注入环境变量：

1. **checker 的 `environ()` 里一并返回**：`FLAG` 之外再加 `OPENAI_API_KEY`；
   注意容器内的环境变量玩家可见（`env` 命令），用限额 key；
2. 让网关走一个免密钥的内网代理，把 `OPENAI_BASE_URL` 指过去。

## 4. 自检

```bash
docker run -d --name aichan -p 18080:18080 \
  -e AICHAN_FLAG='flag{...}' \
  -e OPENAI_API_KEY=... aichan:2026-11-09
curl -s http://127.0.0.1:18080/health
```

预期：`{"ok":true,"sessions":0,"ai_provider":"openai"}`。
