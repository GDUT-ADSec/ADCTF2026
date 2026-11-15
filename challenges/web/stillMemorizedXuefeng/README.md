# 雪峰老师，我还记得你

这是 「2026 年广东工业大学网络安全大赛暨 ADCTF 2026」 Web 方向题目 「雪峰老师，我还记得你」 的源码仓库。

## 快速开始

构建前端 `dist`:

```shell
cd source/frontend
npm run build
```

用 Docker 启动容器（**在 `source` 目录执行**）：

```shell
cd source

docker build -f backend/Dockerfile -t xuefeng:latest .

docker run --rm -p 8000:80 \
  -e CHALLENGE_FLAG='flag{this_is_the_real_one}' \
  --name xuefeng xuefeng:latest
```

访问 `localhost:8000` 即可。
