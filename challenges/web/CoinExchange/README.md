# Coin Exchange — 模拟加密货币现货交易所

支持完全离线环境运行的暗黑风加密货币现货模拟交易系统。前端图表（TradingView `lightweight-charts`）、字体（`@fontsource/inter`、`@fontsource/jetbrains-mono`）及 `BTC` / `ETH` / `USDT` 矢量图标均本地打包，不依赖任何外部 CDN 或在线服务。

## 技术架构

- **后端**：Bun (TypeScript) 单进程，单端口同时提供静态资源托管、REST API 与 WebSocket 服务。
- **数据库**：`@electric-sql/pglite` 纯内存单实例模式，全量使用参数化查询；启动时自动挂载 `/flag.txt`（容器文件系统与 PGlite 虚拟文件系统同步挂载）。
- **通信协议**：
  - **REST API (JSON)**：仅开放 `POST /api/register`（注册并赠送 `100,000 USDT` 初始资金）与 `POST /api/login`（签发 `AccessToken` 与会话级 `signingKey`）。
  - **WebSocket (`/ws`, Protobuf 二进制帧)**：每个 `ClientMessage` 数据包末尾直接追加 `timestamp`、`nonce` 与 `signature`（`HMAC-SHA256(signingKey, 未签名包体字节)`）字段，不额外包外层封包；服务端逐帧剥离尾部 `signature` 字段后校验时间窗、Nonce 防重放及 `timingSafeEqual` 验签；承担鉴权握手、行情订阅、24 小时循环 K 线拉取、市价/限价下单与撮合、撤单、多条件订单查询、资产查询及心跳保活；未鉴权连接拒绝一切业务指令，空闲及未鉴权超时自动断开清理。
- **前端**：React + Vite + TypeScript + Material UI (暗黑主题) + TradingView `lightweight-charts`。

## 容器化部署

```bash
docker compose up --build -d
```

服务默认监听单端口 `http://localhost:3000`，同时通过卷挂载 `./flag.txt:/flag.txt:ro`。

如需纯断网环境运行（验证完全离线渲染）：

```bash
docker build -t coin-exchange:latest .
docker run --rm -p 3000:3000 -v "$(pwd)/flag.txt:/flag.txt:ro" coin-exchange:latest
```

## Hints

- 数据库不是MySQL/Mariadb
- 可以使用目录扫描
- 
