# 雪峰老师，我还记得你 - Writeup

一个 HTTP 集邮册。选手需要让服务端返回对应的 HTTP Response Status Code, 即可获得 flag 碎片。

集齐 18 个 flag 碎片就可以拼成完整 flag 啦 ^ ^

## 设计思路

主要解决的问题在于：服务端如何记录哪些状态码已经被触发。

由于靶机由平台下发，且限制每名选手只能开启一个靶机，遂直接将状态码的激活信息放在容器内存中，不做持久化处理；选手重启靶机后进度清空。

让 Nginx 先一步处理选手发送的 HTTP Request. 至于为什么要加一层 Nginx, 看下面 505 的实现便知。

```mermaid
flowchart LR
  Client -->|Request| nginx[Server0]
  nginx -->|Response| Client
  
  nginx <-->|Request/Response| werkzeug(Server1)
  

  subgraph backend
    werkzeug <-->|WSGI| flask(Application Framework)
  end
```

- User: **选手**的浏览器 / curl / BurpSuite
- Server0: **Nginx**
- Server1: **werkzeug**
- Application Framework: **Flask**

其中，WSGI (Web Server Gateway Interface) 是 Python 语言层面的一种函数调用约定，负责相同进程内的通信，传输 Python 对象。

Flask 作为 Web 应用开发框架，其存在目的就是把底层通用的 HTTP 请求处理、路由、模板渲染等功能封装起来，方便开发者使用。通常，服务端接收 HTTP 报文时只需要 body 和一些常见的 header，并没有给协议层留太多操作空间 —— 查看 HTTP 报文中的 HTTP 版本就是其中一项。

[WSGI 规定的 `environ` 变量](https://peps.python.org/pep-3333/#environ-variables) 中有 `SERVER_PROTOCOL` 这个字段（名字叫“服务器协议”，但是他的语义是“客户端发请求时用的协议版本”，难绷）

问一下 AI, 他说 `SERVER_PROTOCOL` 在 HTTP 版本大于 2.0 时根本不会被赋值...?

<img src="./images/design_1.png" alt="`SERVER_PROTOCOL` 在 HTTP 版本大于 2.0 时根本不会被赋值" width=300>

总之，想要记录 Client 发来的报文的 HTTP 版本，就必须脱离 WSGI，找一个**在 HTTP 解析阶段就能产出响应**的组件，把报文第一行的 `GET / HTTP/1.1` 版本号单独抽出来。

### 505 - HTTP Version not supported

我就是**为了这碟醋（505）才包的这盘饺子（nginx）~**

经过前面的分析得知，WSGI 接口的 HTTP 服务器不会维护 “客户端请求的 HTTP 版本” 的类似字段。也就是说 Flask 根本判断不了 werkzeug 有没有收到不支持的 HTTP 版本，更不会返回 505.

我的思路是：在 werkzeug 接收 Client 请求之前，多加一层能接收 HTTP 版本号的服务器（Nginx）. 为此，需要修改部分 nginx 的默认配置 (`source/backend/docker/conf.d/challenge.conf`)：

```conf
error_page 400 =400 /__record/400;
error_page 414 =414 /__record/414;
error_page 505 =505 /__record/505;

...

location ~ ^/__record/(?<record_status>[0-9]+)$ {
    internal;
    proxy_pass               http://127.0.0.1:5000;
    proxy_set_header         X-Record-Status $record_status;
    proxy_http_version       1.1;
    proxy_set_header         Connection "";
    proxy_set_header         Host $host;
}
```

### 技术选型

前端：React + Vite + BootStrap  
后端：Flask + werkzeug  
服务器：nginx  

## 你可能会用到的工具

- BurpSuite. 一款专业渗透测试综合工具箱。
- `curl`
- 浏览器的 Dev Tools

## 复现方法

### 基本探测

访问 `/robots.txt`, 可以拿到该页面的部分可达路由：

```txt
User-agent: *
Disallow: /api/gallery
Disallow: /api/album
Disallow: /api/trash
Disallow: /api/teapot
Disallow: /ws
```

面板上还有一个图片上传功能，我们可以试着上传并记录下他的 HTTP History:

![上传 / 删除图片的 HTTP History](./images/scan.png)

发现图片的上传和删除是通过 POST 或 DELETE `/api/gallery` 实现的。

至此，这个面板的 API 就被我们探测完了，接下来就是利用这些 API, 让服务端返回 18 个状态码。

### 简单的

- 200 OK：点击即送，GET 任意路由即可。

- 201 Created：POST `/api/gallery`, MIME 类型需为图片。

- 301 Moved Permanently：GET `/api/album`.

- 307 Temporary Redirect：GET `/api/trash`.

---

- 401 Unauthorized: 不带 `Authorization` header, GET `/static/00_xuefeng.jpg`; 或者直接在网页上点击 19 号图片，客户端会发一次同样的请求。

什么，你问我正确的 `Authorization` 头上哪里找？去看源码就知道了（不过这个 auth 头对解题没用，嘻嘻）

---

- 404 Not Found：访问任意不存在的资源即可。

> 如果你使用 nuclei 等目录扫描 / 探测工具，扫描的过程可以顺手点亮 404.

---

- 405 Method Not Allowed：比如 PUT `/api/gallery`.

### 小众一点的

- 403 Forbidden：带错误的 `Authorization` header, GET `/static/00_xuefeng.jpg`

- 409 Conflict: 图片上传数量达到上限（10 张）后，再尝试上传图片

---

- 411 Length Required: POST 请求中没有带 `Content-Length` header.

> 如果你使用 BurpSuite, 可以取消勾选 "Update Content-Length", 然后在重放时手动删除 `Content-Length` header.

![在 BurpSuite 中取消勾选 "Update Content-Length"](./images/411.png)

---

- 412 Precondition Failed: 删除图片时不带 `If-Match` header

- 414 Request-URI Too Large: 向一个超长 URI 发送请求（本题的服务端规定，若超过 8192 bytes 长度，则由 Flask 返回 414; 超过 64 KB 的，由 Nginx 返回 414.）

- 415 Unsupported Media Type: POST 请求体带上非图片文件（比如 `text/plain`）

### 复杂一点的

- 418 I'm a Teapot: GET `/api/teapot`. [参考](https://developer.mozilla.org/zh-CN/docs/Web/HTTP/Reference/Status/418)

---

- 503 Service Unavailables

通过快速发送请求让服务器“暂时宕机”。可以写一个 Python 脚本，比如：

```python
import time
import urllib.request

URL = "http://localhost:8000/api/gallery"
PNG = bytes.fromhex(
    "89504e470d0a1a0a0000000d4948445200000001000000010802000000907753de"
    "0000000c49444154789c63f8cfc0000003010100c9fe92ef0000000049454e44ae426082"
)

for i in range(1, 9):
    boundary = "----xb"
    body = (
        f"--{boundary}\r\n"
        'Content-Disposition: form-data; name="image"; filename="x.png"\r\n'
        "Content-Type: image/png\r\n\r\n"
    ).encode() + PNG + f"\r\n--{boundary}--\r\n".encode()
    req = urllib.request.Request(
        URL, data=body, method="POST",
        headers={"Content-Type": f"multipart/form-data; boundary={boundary}"},
    )
    try:
        with urllib.request.urlopen(req) as r:
            print(i, r.status)
    except urllib.error.HTTPError as e:
        print(i, e.code)
```

本题设定的请求频率上限是 "1s 内上传图片数量不超过 5". 详见 `challenges/web/still-memorized-xuefeng/source/backend/src/app.py` 中的 `_checkUploadRate()` 函数，用**滑动窗口**控制单位时间的上传数。

---

- 101 Switching Protocol

向 `/ws` 路由发送 GET 请求，带上 `Sec-WebSocket-Key` 头：

```http
GET /ws HTTP/1.1
Host: localhost:8000
Connection: Upgrade
Upgrade: websocket
Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==
Sec-WebSocket-Version: 13
```

当然，也可以直接在浏览器 Dev Tools 的 Console 中新建一个 WebSocket 对象来建立连接。

```js
new WebSocket(`ws://${location.host}/ws`)

await fetch('/api/progress').then(r => r.json()).then(d => d.fragments['1'])
```

![在浏览器控制台新建 WebSocket 连接](./images/101.png)

---

- 505 HTTP Version Not Support

填一个不存在的 HTTP 版本，比如：

```http
GET / HTTP/9.9
```

## 参考资料

[HTTP 状态码 - 菜鸟教程](https://www.runoob.com/http/http-status-codes.html)
