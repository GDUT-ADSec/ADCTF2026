# 雪峰老师，我还记得你 —— 设计文档

> 本文档记录**已确认的设计决策**与**接口契约**。
> 所有结论都经过本地实测（nginx + Flask 真实环境），不是纸面推演。
> 实测记录见 §9「实测依据」。

---

## 1. 题目概述

选手的靶机是一个独立 Docker 容器，容器内跑 `nginx → Flask`。
选手通过构造 / 重放 HTTP 请求，让服务端返回指定的 **18 个状态码**；
每触发一个，服务端返回一块对应的 flag 碎片。集齐 18 块拼起来就是完整 flag。

- 进度**绑定容器**，不按 session 区分（一个容器一个选手，天然隔离）。
- 所有数据**不落盘**，纯内存；容器重启即清零。
- 碎片通过响应头 `X-Challenge-Fragments` 下发（因为 101/301/204 等响应不能带 body）。

---

## 2. 架构

### 2.1 部署形态

```text
┌──────────────────────────────────────────┐
│ Docker 容器（每选手一个）                │
│                                          │
│   nginx :80                              │
│     ├─ /         → 静态文件（前端 dist） │
│     └─ /api, /assets → proxy_pass        │
│                    ↓                     │
│   Flask :5000（仅容器内网，不对外）      │
│     └─ 内存 dict：进度 / 碎片 / 计数器   │
└──────────────────────────────────────────┘
```

- 对外只暴露 nginx 的 80 端口。Flask 只监听容器内网，选手无法直接访问。
- 前端由 `vite build` 产出 `dist/`，交给 nginx 静态托管（**不用 vite dev server**）。

### 2.2 状态码由谁产生（实测确认）

这是本方案最关键的一张表。**不是所有状态码都由 Flask 产生** —— nginx 在解析请求行阶段就拦掉了几个，Flask 根本收不到请求。

| 状态码 | 响应由谁写出 | 记录点 | 选手怎么触发 |
| --- | --- | --- | --- |
| 101 | **Flask** | `after_request` | `Upgrade` 头（注意 websocket 特例，见 §4.3） |
| 200 | Flask | `after_request` | 任意成功响应（`GET /`、`/robots.txt` 等，不限 `/api/`） |
| 201 | Flask | `after_request` | `POST /api/gallery` 上传图片 |
| 301 | Flask | `after_request` | `GET /api/album` |
| 307 | Flask | `after_request` | `GET /api/trash` |
| 400 | Flask | `after_request` | 参数非法 / 畸形 JSON |
| 401 | Flask | `after_request` | 缺认证头 |
| 403 | Flask | `after_request` | `GET /api/assets/private/<file>` |
| 404 | Flask | `after_request` | 不存在的路径（不限 `/api/`） |
| 405 | Flask | `after_request` | 方法不匹配（不限 `/api/`） |
| 409 | Flask | `after_request` | 资源状态冲突 |
| 411 | Flask | `after_request` | POST **完全不带** `Content-Length` |
| 412 | Flask | `after_request` | `If-Match` 不匹配 |
| 414 | **Flask**（推荐） | `before_request` / `after_request` | URI 超过 8KB（nginx 缓冲已调大） |
| 415 | Flask | `after_request` | `Content-Type` 不支持 |
| 418 | Flask | `after_request` | 彩蛋路径 |
| 503 | Flask | `after_request` | 同容器短时间高频请求 |
| 505 | **nginx** | `error_page` → Flask `/__record/505` | 请求行版本号非法（如 `HTTP/9.9`） |

**结论：18 个全部可记录。其中 17 个由 Flask 写出，505 由 nginx 写出但由 Flask 记录。**

> ⚠️ 对外描述（题目页 / writeup）不要写「18 个都由 Flask 实现」，不准确。
> 准确说法是「18 个都能被记录，505 由 nginx 产生后由后端记录」。

### 2.3 记录语义

记录的是**实际写出的状态码**，不是 handler「打算返回」的状态码。

- **Flask 产生的 17 个**：统一在 `after_request` 里读 `response.status_code` 记录。
  实测确认：**包括 errorhandler 返回的 101，`after_request` 也会被触发**（见 §9）。
  唯一例外是 414：`before_request` 里另有一次显式 `addSeq`（不依赖 URL 前缀），
  与 `after_request` 重叠，靠 `addSeq` 幂等去重（见 §4.2）。
- **nginx 产生的 505（以及极端情况下的 400/414）**：nginx 通过 `error_page`
  内部重定向到 Flask 的 `/__record/<code>`，Flask 在这个端点里记录。

两条链路都会在**状态行发给客户端之前**完成记录。

#### 记录范围：全站，只有一个例外

`after_request` 不再按 URL 前缀过滤，**所有**由 Flask 写出的响应都计入，仅显式排除
`/__record/`（见下）。因此以下路径也会点亮状态码：

| 请求 | 点亮 | 说明 |
| --- | --- | --- |
| `GET /`、`GET /robots.txt` | 200 | 首页 / 任意成功响应都算 |
| `POST /` 等（方法不匹配） | 405 | 不限于 `/api/` |
| `GET /<不存在的路径>` | 404 | 打错路径、扫描器探测都会点亮 |

> 这是**记录语义一致性的必然结果**，不是漏洞：既然记录的是实际写出的状态码，
> 就不该按 URL 人为裁剪。代价是 404 / 405 / 200 的难度显著降低（见 §10）。

反向的一面同样成立：**不经过 Flask 的响应一律不记录**。nginx 直接应答的
`/static/` 静态文件（`try_files` 命中时）、`/__nginx_health`（`return 200`）、
`/favicon.*`（`return 204`）都不会进 `after_request`，因此不算触发。

#### 为什么要排除 `/__record/`

`/__record/<code>` 是 nginx `error_page` 内部重定向的落点，它**返回给 nginx 的状态码是 200**，
真正的 400/414/505 由 nginx 用 `=400` / `=414` / `=505` 回写客户端。若不排除，会出现两个问题：

- 每次触发 nginx 侧状态码都会**顺带把 200 也点亮**，破坏「一次触发 = 一个碎片」的语义
- `/__record/<未映射的 code>` 内部 `abort(404)`，会把 404 也记进去，链路行为不可推演

因此 `recordStatus()` 开头显式 `return response` 跳过该前缀；该端点的记录由
`recordFromNginx()` 内部完成（它读的是 URI 里的 `<code>`，不是 `response.status_code`）。

---

## 3. 接口设计

### 3.1 通用约定

- Base：`/api`
- 请求 / 响应：`application/json`（上传接口除外，用 `multipart/form-data`）
- 无需任何认证 —— 一个容器一个选手，容器本身就是身份
- **进度不按 session 区分**，所有接口都读写同一个全局进度

### 3.2 进度查询

```http
GET /api/progress
```

**响应 200：**

```json
{
  "sessionId": "container-7f3a9c",
  "triggeredSeqs": [1, 2, 3, 6, 9],
  "fragments": {
    "1": "FLAGPART01-xxxxxxxx-1A2B3C4D",
    "2": "FLAGPART02-yyyyyyyy-2B3C4D5E",
    "3": "FLAGPART03-zzzzzzzz-3C4D5E6F",
    "6": "FLAGPART06-aaaaaaaa-4D5E6F70",
    "9": "FLAGPART09-bbbbbbbb-5E6F7081"
  },
  "totalFragments": 18
}
```

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `sessionId` | string | **容器 ID**（`HOSTNAME`）。保留该字段名是为了前端改动最小 |
| `triggeredSeqs` | number[] | 已触发的序号，升序去重，取值 1~18 |
| `fragments` | Record<string, string> | 序号（字符串键）→ 碎片。只含已触发的 |
| `totalFragments` | number | 恒为 18 |

> **注意**：这个接口本身返回 200，所以调用它就会点亮序号 02。这是设计使然
> （记录的是实际写出的状态码），不是 bug。同理，打开首页 `GET /` 也会点亮 200。

### 3.3 相册上传（点亮 201）

```http
POST /api/gallery
Content-Type: multipart/form-data
```

表单字段：`image`（文件）

**响应 201：** 同上结构的一条上传记录

```json
{
  "seq": 21,
  "code": 201,
  "name": "photo.jpg",
  "imageUrl": "/api/gallery/upload-21.jpg",
  "mime": "image/jpeg",
  "size": 20480,
  "uploadedAt": "2026-11-11T10:30:00Z",
  "sessionId": "container-7f3a9c",
  "fileName": "upload-21.jpg"
}
```

**错误：**

| 状态码 | 条件 | 响应体 |
| --- | --- | --- |
| 400 | 没带文件 / 表单字段名错 | `{"error": "..."}` |
| 409 | 已达上限（10 张） | `{"error": "..."}` |
| 411 | **完全不带 `Content-Length`** | `{"error": "..."}` |
| 415 | `Content-Type` 不是 multipart | `{"error": "..."}` |

> 411/415/409/400 都在这一个接口上做，选手改一个请求就能试出不同状态码。

### 3.4 相册列表（点亮 200）

```http
GET /api/gallery
```

**响应 200：**

```json
{
  "builtin": [ { ... } ],
  "uploads": [ { ... } ],
  "total": 21,
  "limits": {
    "maxUploadBytes": 1048576,
    "maxUploadsPerSession": 10,
    "yourUploads": 1
  }
}
```

### 3.5 相册删除

```http
DELETE /api/gallery/<fileName>
```

ea**响应 200** / **404**（文件不存在） / **412**（缺 `If-Match` 或不匹配，见 §3.8）

### 3.6 重定向（点亮 301 / 307）

| 接口 | 状态码 | Location |
| --- | --- | --- |
| `GET /api/album` | 301 | `/api/gallery` |
| `GET /api/trash` | 307 | `/api/gallery` |

### 3.7 认证（点亮 401）与受限资源（点亮 403）

```http
GET /static/00_xuefeng.jpg
```

雪峰老师的原图，**同一个 URL 承载三级状态机**：

| 请求 | 状态 |
| --- | --- |
| 不带 `Authorization` | **401** + `WWW-Authenticate: Xuefeng realm="xuefeng-photo"` |
| 带了但不对 | **403** |
| 正确凭据 | **200**（原图） |

- 页面第 19 格点击后**不带** `Authorization`，所以点亮 **07 号 401**
- 08 号 403 需要选手自己带上一个错误的 `Authorization` 重放（见 writeup）
- 正确凭据是彩蛋，不给任何提示

> `WWW-Authenticate` 的 realm **必须是 ASCII**：HTTP 头按 latin-1 编码，
> 写成中文会让响应头编码失败，401 直接变成 500。

> 实测确认：受限资源必须走 Flask 路由，不能交给 nginx 的静态目录。
> 交给 nginx 的话 403 由 nginx 产生，Flask 不会记录 → 假阴性。

### 3.8 条件请求（点亮 412）

```http
DELETE /api/gallery/<fileName>
```

删除图片时必须带 `If-Match: <etag>`，否则 **412**。ETag 由图片内容派生，
可从 `POST /api/gallery` 的 201 响应、`GET /api/gallery` 列表项、
或 `GET /api/gallery/<fileName>` 的响应头拿到。

- `If-Match` **强比较**：`W/"x"` 不匹配 `"x"`
- `If-Match: *` 表示「任意现存表示」，等价于无条件删除
- 资源不存在时返回 **404**，优先于 412 判定

> 前端「删除」按钮会自动带上 ETag；412 需要选手自行重放一次不带 `If-Match`
> 的请求才能触发。

### 3.9 内容协商（点亮 414 / 415）

| 触发 | 状态码 |
| --- | --- |
| URI 长度 > 8192 字节 | **414** |
| `POST /api/echo` 且 `Content-Type` 不是 `application/json` | **415** |

> 414 由 Flask 判定（nginx 缓冲已调大，`client_header_buffer_size 32k` +
> `large_client_header_buffers 8 64k`，让 ≤64KB 的 URI 能透传）。
> 超过 64KB 的由 nginx 自己返回 414，走 error_page 记录 —— 两条路都能点亮。

### 3.10 418 彩蛋

```http
GET /api/teapot
```

### 3.11 冲突（点亮 409）

```http
POST /api/gallery
```

已达上限（10 张）时返回 **409**。

### 3.12 503 过载（点亮 503）

同容器在 **1 秒内请求 ≥ 5 次** `POST /api/gallery` 时返回 503。

- 必须可自动恢复：冷却 **10 秒**后恢复正常
- 不能影响已有进度
- 不能用真实资源耗尽实现

### 3.13 记录端点（nginx 专用，选手不可直接访问）

```http
GET /__record/<code>
```

- **只允许 nginx 内部访问**：用 `internal;` 指令限制，选手直接访问会得到 404
- 记录 `<code>` 为已触发，返回 200 + `X-Challenge-Fragments`
- 响应头会被 nginx 透传给客户端，因此选手能拿到碎片
- **`after_request` 会跳过 `/__record/`**：该端点返回给 nginx 的是 200，
  真实状态码只存在于 URI 与 `X-Record-Status` 头里，交给 `recordFromNginx()` 记录；
  若让 `after_request` 也参与，会顺带点亮 200（见 §2.3）

> 实测确认：`error_page 400 =400 /__record/400` 这种形式可行，
> 但 `@named_location` 形式在请求行错误时会报 `empty URI in redirect`，
> **必须用 URI 形式**。另外 `$status` 变量在这条路径上不可靠（实测为 `000`），
> 状态码必须**编码在 URI 里**。

### 3.14 WebSocket Endpoint `/ws`

将协议升级为 WebSocket. 客户端请求时必须带上 header `Sec-WebSocket-Key`, 否则返回 400:

```http
GET /ws HTTP/1.1
Host: localhost:8000
Upgrade: websocket
Connection: Upgrade
Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==
Sec-WebSocket-Version: 13
Origin: http://localhost:8000

```

需保证选手用浏览器 Console 新建 WebSocket 对象也能连接上。

---

## 4. 关键技术决策（实测支撑）

### 4.1 为什么 505 必须交给 nginx

实测：发送 `GET / HTTP/9.9` 和 `GET / HTTP/2.0` 时，nginx 在解析请求行阶段就返回 505，
**Flask 完全收不到请求**。这是 nginx 的解析行为，无法通过配置改变。

补救：`error_page 505 =505 /__record/505`，让 nginx 额外发一个请求给 Flask 记录。

### 4.2 为什么 414 推荐放 Flask

nginx 默认缓冲下，超长 URI 会被 nginx 拦下返回 414，Flask 收不到。
调大缓冲后（实测 `client_header_buffer_size 32k` + `large_client_header_buffers 8 64k`），
9KB~60KB 的 URI 能透传到 Flask，由 Flask 自己判 414。

好处：判定阈值自己可控（8KB），选手不用发 64KB 的离谱请求。

> 注：414 的响应由 Flask 写出，因此 `after_request` 本来就会记录它。
> `before_request` 里的那一次显式 `addSeq` 现在与 `after_request` 重叠，
> 属于冗余埋点 —— 靠 `addSeq` 的幂等性保证不会重复计数
> （`before_request` 里没有日志，`recorded: 414` 只会打印一次）。
> 保留它是为了「超长 URI 一定被记录」不依赖 `after_request` 的实现细节。

### 4.3 101 的 werkzeug 特例（重要）

**werkzeug 会把带 `Upgrade: websocket` 的请求特殊对待**，按 WebSocket 路由匹配
（源码 `werkzeug/routing/map.py:307`）。普通 `@app.get()` 匹配不上，直接返回 400。

实测矩阵：

| 请求 | 结果 |
| --- | --- |
| 无 `Upgrade` 头 | 101 ✅ |
| `Upgrade: h2c` | 101 ✅ |
| `Upgrade: foo` | 101 ✅ |
| `Upgrade: websocket` | **400** ❌ |
| `Connection: Upgrade` + `Upgrade: websocket` + `Sec-WebSocket-*` | **400** ❌ |

**解决方案**：注册 `@app.errorhandler(BadRequest)`，捕获这个 400，改写成 101。

实测确认：加了 errorhandler 后，完整 WebSocket 握手也能拿到 101 + 碎片头。

### 4.4 after_request 覆盖 errorhandler 的 101（实测确认）

关键问题：errorhandler 返回的 101，`after_request` 会不会触发？

**实测：会触发。** 日志：

```text
@@@ ERRORHANDLER BadRequest Upgrade='websocket'
@@@ AFTER_REQUEST path='/ws' status=101
```

所以「统一在 `after_request` 记录」这条设计成立，不需要在 errorhandler 里重复埋点。

### 4.5 411 的触发条件（严格口径，已确认）

**必须完全不带 `Content-Length` 头**才返回 411。带 `Content-Length: 0` 视为正常，返回 200。

**选手注意：`curl` 会自动加 `Content-Length`**，所以 curl 默认无法触发 411。
可用方式：

```bash
# 方式一：手写原始报文
printf 'POST /api/gallery HTTP/1.1\r\nHost: x\r\n\r\n' | nc <target> 80

# 方式二：curl 强制 HTTP/1.0（不自动加）
curl --http1.0 -X POST http://<target>/api/gallery
```

> ⚠️ **待验证**：Burp Suite Repeater 是否会保留「手动删除 Content-Length」的报文。
> 写题时必须实际测一次。如果 Burp 会自动补回，需要在题目描述里说明「411 需用 nc 或 --http1.0」。

### 4.6 nginx → Flask 的 hop-by-hop 头

`Upgrade` 和 `Connection` 是 hop-by-hop 头，nginx **默认不透传**。
必须显式配置，否则 Flask 看不到客户端想升级：

```nginx
map $http_upgrade $connection_upgrade {
    default upgrade;
    ''      close;
}

proxy_set_header Upgrade $http_upgrade;
proxy_set_header Connection $connection_upgrade;
```

> ⚠️ 副作用：普通请求的 `Connection` 会被改写成 `close`（因为 `$http_upgrade` 为空）。
> 这会关闭 keep-alive。如果在意性能，可以用 `map` 区分，但本题不在意。

---

## 5. Flag 与碎片

### 5.1 定义

碎片就是完整 flag 的**纯文本切片**，没有额外包装：

```python
FRAGMENTS = {1: "fla", 2: "g{", ..., 18: "0}"}
```

> 早期设计里想过加 `FLAGPART{序号}-{片段}-{校验值}` 的包装和 CRC 校验，
> 实际实现时去掉了 —— 选手要拼 flag，多余的包装只会增加干扰。

### 5.2 切分规则

先把 `flag{` 和 `}` 摘掉，中间部分按 `k, r = divmod(len(inner), 18)` 均分
（序号 01~`r` 各取 `k + 1` 字符，其余取 `k`），
然后**把 `flag{` 拼回第 1 份、`}` 拼到最后一份**。

实测示例（`flag{this_is_the_real_one}`，`len(inner) = 20`）：

```text
1:  'flag{th'      ← 带完整前缀
2:  'is'
...
18: 'e}'           ← 带完整后缀
拼接 == 原始 flag
```

这样做的好处：任意一份单独看都是「可读的字符串」，不会出现 `g{` / `fla` 这种半截花括号。

约束：

- flag 必须以 `flag{` 开头、`}` 结尾，否则抛 `ValueError`
- 中间部分长度 `>= 18`，否则会切出空碎片（`ProgressStore.addSeq` 会跳过空碎片，
  导致该序号永远拿不到内容）

### 5.3 下发方式

- 平台通过环境变量 `CHALLENGE_FLAG` 注入**完整 flag**
- 容器启动时读取、切分、生成碎片
- 靶机只返回碎片，**不暴露完整 flag**
- 最终校验由平台完成，容器不做

---

## 6. 状态码清单（18 个）

| 序号 | 状态码 | 名称 |
| --- | --- | --- |
| 01 | 101 | Switching Protocol |
| 02 | 200 | OK |
| 03 | 201 | Created |
| 04 | 301 | Moved Permanently |
| 05 | 307 | Temporary Redirect |
| 06 | 400 | Bad Request |
| 07 | 401 | Unauthorized |
| 08 | 403 | Forbidden |
| 09 | 404 | Not Found |
| 10 | 405 | Method Not Allowed |
| 11 | 409 | Conflict |
| 12 | 411 | Length Required |
| 13 | 412 | Precondition Failed |
| 14 | 414 | Request URI Too Large |
| 15 | 415 | Unsupported Media Type |
| 16 | 418 | I'm a Teapot |
| 17 | 503 | Service Unavailable |
| 18 | 505 | HTTP Version Not Support |

> 这份清单是**唯一数据源**：页面清单、碎片序号、进度统计都从这里派生，
> 不允许在别处再抄一份。

---

## 7. 前端页面

- 18 格状态码清单，已点亮的有视觉区分
- 进度自查面板：容器 ID、已触发 n/18、已获得的碎片
- **不显示任何触发方法或提示**
- 相册上传组件（点亮 201）
- 第 19 格「入口格」：点击请求 `/static/00_xuefeng.jpg`（不带 `Authorization`，点亮 **401**；403 需手动重放）
- 网站的可访问路径位于 `/robots.txt` 中

---

## 8. 部署

### 8.1 环境变量

| 变量 | 必填 | 默认 | 说明 |
| --- | --- | --- | --- |
| `CHALLENGE_FLAG` | **生产必填** | `flag{dev_0000...}` | 完整 flag，启动时切成 18 份。未设置会打印 warning |
| `CHALLENGE_WEB_ROOT` | 否 | `frontend/dist` | 前端构建产物目录（镜像里是 `/srv/www`） |
| `CHALLENGE_ASSETS_DIR` | 否 | `backend/assets` | 受限原图目录（镜像里是 `/app/assets`） |

> `CHALLENGE_FLAG` 未设置时会退回开发用假 flag `flag{dev_0000...}` 并打印 warning，
> 保证本地 `flask run` 能直接跑。切分逻辑见 `constants.py` 的 `_splitFlag`。

### 8.2 nginx 关键配置

```nginx
server {
    listen 80;

    # nginx 解析阶段产生的错误 → 内部重定向给 Flask 记录，再原样返回状态码
    error_page 400 =400 /__record/400;
    error_page 414 =414 /__record/414;
    error_page 505 =505 /__record/505;

    # 调大缓冲，让超长 URI 能透传到 Flask（由 Flask 判 414）
    client_header_buffer_size 32k;
    large_client_header_buffers 8 64k;
    client_max_body_size 8m;

    location / {
        proxy_pass http://127.0.0.1:5000;
        proxy_set_header Host $host;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection $connection_upgrade;
        proxy_read_timeout 5s;
    }

    # 记录端点：只允许 nginx 内部访问
    location ~ ^/__record/(?<record_status>[0-9]+)$ {
        internal;
        proxy_pass http://127.0.0.1:5000;
        proxy_set_header X-Record-Status $record_status;
        proxy_http_version 1.1;
        proxy_set_header Connection "";
    }
}
```

### 8.3 注意事项

- `error_page` 的记录路径**必须用 URI 形式**（`/__record/400`），
  不能用 `@named_location`（请求行错误时会报 `empty URI in redirect`）
- 状态码要**编码在 URI 里**，不能用 `$status`（实测该变量在错误路径上为 `000`）
- `internal;` 保证选手无法直接访问记录端点

---

## 9. 实测依据

以下结论全部在本地 `nginx:latest` + Flask 3.1.3 / werkzeug 3.1.9 环境真实跑出：

| 结论 | 验证方式 | 结果 |
| --- | --- | --- |
| nginx 产生 505 | 发 `HTTP/9.9`、`HTTP/2.0` | ✅ 505，Flask 未收到 |
| nginx 产生 400 | 发 `GARBAGE`、`G@T /` | ✅ 400，Flask 未收到 |
| nginx 产生 414 | 发 100KB URI | ✅ 414 |
| 调大缓冲后长 URI 透传 | 发 9KB/20KB/40KB URI | ✅ 到后端，返回 200 |
| error_page 内部重定向记录 | `error_page 400 =400 /__record/400` | ✅ Flask 收到，碎片头透传 |
| 碎片头经 error_page 到客户端 | 上述 + 检查响应头 | ✅ `X-Challenge-Fragments` 存在 |
| 101 经 nginx 透传 | `Upgrade: h2c` | ✅ 101 + 碎片头 + 连接关闭 |
| `Upgrade: websocket` 被 werkzeug 劫持 | 发完整 WS 握手 | ❌ 400 |
| errorhandler 救回 101 | 加 `@app.errorhandler(BadRequest)` | ✅ 101 + 碎片头 |
| after_request 覆盖 errorhandler 101 | 打印 after_request 日志 | ✅ 触发，status=101 |
| 411 严格口径可行 | 发不带 Content-Length 的 POST | ✅ Flask 收到，返回 411 |
| nginx 不透传无 CL 的 POST | 同上 | ✅ 透传（nginx 1.3.9+） |
| hop-by-hop 头需显式配置 | 不加 `proxy_set_header Upgrade` | ❌ 后端看不到 Upgrade |
| 12 个常规状态码透传 | 201/301/307/400/401/403/404/405/409/412/415/418 | ✅ 全部原样 |
| `after_request` 不按 URL 前缀过滤 | Flask test client 打 `GET /nonexistent`、`POST /` | ✅ 记录 404 / 405 |
| `/__record/` 被 `after_request` 跳过 | Flask test client 打 `/__record/505`、`/__record/999` | ✅ 505 只记序号 18、不再附带 200；未映射的 999 什么都不记；待 nginx 全链路回归 |

---

## 10. 已知取舍

| 取舍 | 后果 | 为什么接受 |
| --- | --- | --- |
| 进度绑容器、不按 session | 选手换浏览器不影响进度 | 一容器一选手，容器即身份 |
| 不落盘 | 容器重启进度清零 | 平台重启是少数情况，实现简单 |
| 200 一打开页面就到手 | 难度降低 | 记录语义使然，改特判反而破坏一致性 |
| 404 可能手滑点亮 | 难度降低 | 同上 |
| 记录范围是全站（只排除 `/__record/`） | 任意不存在的路径点亮 404、任意错误方法点亮 405、`GET /` 点亮 200 | 与「记录实际写出的状态码」保持一致；按 URL 前缀裁剪会让记录语义变成「部分站点的状态码」，无法自圆其说 |
| 101 不做真实协议切换 | 写完即关连接 | 得分点在响应头，后续连接无所谓 |
| 503 用计数器模拟 | 不是真实资源耗尽 | 真实压测跨机器不可复现，可能打崩容器 |
| 505 由 nginx 产生 | 严格说不算「Flask 实现」 | nginx 架构下无法避免，error_page 记录可接受 |

---

## 11. 待验证事项

| # | 事项 | 影响 |
| --- | --- | --- |
| 1 | **Burp Suite 是否自动补 `Content-Length`** | 若补，411 只能用 nc 或 `--http1.0`，需在题目描述说明 |
| 2 | `Upgrade: websocket` 路径下 101 的 after_request 记录是否稳定 | 已实测一次通过，完整实现时需回归 |
| 3 | 101 写完立即关闭连接，curl 是否稳定不挂 | 已实测不挂，需在最终镜像复验 |
