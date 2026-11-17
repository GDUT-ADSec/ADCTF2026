# 雪峰老师，我还记得你

这是 「2026 年广东工业大学网络安全大赛暨 ADCTF 2026」 Web 方向题目 「雪峰老师，我还记得你」 的源码仓库。

## 快速开始

用 Docker 启动容器（**在 `source` 目录执行**）：

```shell
cd challenges/web/stillMemorizedXuefeng/source

docker build -f backend/Dockerfile -t xuefeng:latest .

docker run --rm -p 8000:80 \
  -e FLAG='flag{this_is_a_test_flag_for_challenge_still_remembered_xuefeng}' \
  --name xuefeng xuefeng:latest
```

> 注意：本地 Docker 启动靶机时，`FLAG` 花括号 `{}` 中内容的长度**不应少于 18 个字符**。

访问 `localhost:8000` 即可。
