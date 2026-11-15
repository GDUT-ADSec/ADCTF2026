"""Flask 应用入口：业务接口 + 同源托管 `frontend/dist` 的前端产物。

目录约定（相对仓库根）：

- `source/frontend/dist/index.html`  —— 页面入口
- `source/frontend/dist/static/`     —— Vite 产物
"""

from __future__ import annotations

import time, base64, hashlib

from flask import Flask, abort, jsonify, send_from_directory, request, redirect, url_for, Response
from werkzeug.exceptions import BadRequest

from constants import (
    DIST_DIR,
    UPLOAD_DIR,
    TOTAL_FRAGMENTS,
    STORE,
    GALLERY,
    MAX_UPLOAD_BYTES,
    MAX_UPLOADS,
    UPLOAD_WINDOW,
    UPLOAD_LIMIT,
    UPLOAD_COOLDOWN,
    _LOCK, _HITS, _BLOCKED_UNTIL
)

# 状态码 → 碎片序号
STATUS_SEQ = {101: 1, 200: 2, 201: 3, 301: 4, 307: 5, 400: 6, 401: 7, 403: 8,
              404: 9, 405: 10, 409: 11, 411: 12, 412: 13, 414: 14,
              415: 15, 418: 16, 503: 17, 505: 18}

# 访问 /static/00_雪峰.jpg 的 auth 头
_XUEFENG_AUTH = "xtfglkuiwohljideni"

# 测试用flag碎片
FRAGMENTS = {
    1: "flag{0101}",
    2: "flag{0202}",
    3: "flag{0303}",
    4: "flag{0404}",
    5: "flag{0505}",
    6: "flag{0606}",
    7: "flag{0707}",
    8: "flag{0808}",
    9: "flag{0909}",
    10: "flag{1010}",
    11: "flag{1111}",
    12: "flag{1212}",
    13: "flag{1313}",
    14: "flag{1414}",
    15: "flag{1515}",
    16: "flag{1616}",
    17: "flag{1717}",
    18: "flag{1818}",
}


def _checkUploadRate() -> float:
    """图片上传队列的请求频率限制，返回的值表示下一次上传需等待的时间"""
    global _BLOCKED_UNTIL
    now = time.monotonic()
    with _LOCK:
        if now < _BLOCKED_UNTIL:
            return _BLOCKED_UNTIL - now

        _BLOCKED_UNTIL = 0.0
        while _HITS and now - _HITS[0] > UPLOAD_WINDOW:
            _HITS.popleft()

        if len(_HITS) >= UPLOAD_LIMIT:
            _BLOCKED_UNTIL = now + UPLOAD_COOLDOWN
            return UPLOAD_COOLDOWN

        _HITS.append(now)
        return 0.0


app = Flask(
    __name__,
    static_folder=str(DIST_DIR / "static"),
    static_url_path="/static",
)

@app.before_request
def reqUriTooLong():
    if len(request.full_path) > 8192:
        # 选手请求的 URL 不在 after_request 的维护范围内，也应当记录
        if not request.path.startswith(("/api/", "/static/", "/ws/")):
            seq = STATUS_SEQ.get(414)
            if seq is not None:
                STORE.addSeq(seq, FRAGMENTS.get(seq))
        return "URI too long", 414, {"Content-Type": "text/plain; charset=utf-8"}


@app.get("/")
def getIndex():
    """返回前端入口页"""
    if not (DIST_DIR / "index.html").is_file():
        return (
            f"题目构建失败（前端）。请联系出题人。",
            503,
            {"Content-Type": "text/plain; charset=utf-8"},
        )
    return _send_dist_file("index.html")



def _send_dist_file(relpath: str):
    """从 dist 目录取文件，并避免路径穿越。"""
    target = (DIST_DIR / relpath).resolve()
    if DIST_DIR != target and DIST_DIR not in target.parents:
        abort(404)  # 越界一律不给
    response = send_from_directory(DIST_DIR, relpath)
    # index.html 不能缓存，否则改版后浏览器还拿旧入口；带 hash 的静态资源可以长缓存。
    if relpath == "index.html":
        response.headers["Cache-Control"] = "no-cache"
    else:
        response.headers["Cache-Control"] = "public, max-age=3600"
    return response


@app.errorhandler(404)
def not_found(_error):
    return {"error": "not found"}, 404

@app.get("/robots.txt")
def robots():
    return _send_dist_file("robots.txt")

@app.get("/static/00_雪峰.jpg")
def xuefeng():
    """
    不带 Authorization -> 401
    auth 错误 -> 403
    auth 正确 -> 200
    """
    auth = (request.headers.get("Authorization") or "").strip()
    if not auth:
        return jsonify({"msg": "Authorization header needed."}), 401

    if auth != _XUEFENG_AUTH:
        return jsonify({"msg": "403 Forbidden"}), 403
    
    return send_from_directory(DIST_DIR / "static", "00_雪峰.jpg")


@app.get("/api/progress")
def getProgress():
    seqs, fragments = STORE.read()
    return jsonify({
        "sessionId": "this_is_a_session_id", # TODO sid 字段多余，要删掉
        "triggeredSeqs": seqs,
        "fragments": fragments,
        "totalFragments": TOTAL_FRAGMENTS,
    })

@app.route("/api/gallery", methods=["GET", "POST"])
def gallery():
    if request.method == "POST":
        # 若完全不带 Content-Length, 返回 411
        if request.content_length is None and request.headers.get("Transfer-Encoding") is None:
            return "Length Required", 411, {"Content-Type": "text/plain; charset=utf-8"}

        retry = _checkUploadRate()
        if retry > 0:
            return (
                jsonify({"error": "上传过于频繁，请稍后再试"}),
                503,
                {"Retry-After": str(int(retry) + 1)},
            )

        message, status, photo = GALLERY.upload(request)
        if photo is None:
            return message, status, {"Content-Type": "text/plain; charset=utf-8"}
        return jsonify(photo.toDict()), 201

    # GET
    uploads = GALLERY.listing()
    return jsonify({
        "builtin": [],
        "uploads": uploads,
        "total": len(uploads),
        "limits": {
            "maxUploadBytes": MAX_UPLOAD_BYTES,
            "maxUploads": MAX_UPLOADS,
            "usedUploads": len(uploads),
        },
    })


@app.get("/api/gallery/<path:filename>")
def getGalleryImage(filename: str):
    """读取一张上传的图片；文件名只可能是 `upload-<seq>.<ext>`。"""
    photo = GALLERY.get(filename)
    if photo is None:
        abort(404)
    response = send_from_directory(UPLOAD_DIR, filename)
    # 与 DELETE 的 If-Match 同源，选手可以直接从这里取 ETag
    response.headers["ETag"] = photo.etag
    return response


@app.delete("/api/gallery/<path:filename>")
def deleteGalleryImage(filename: str):
    """删除自己上传的图片；必须带 `If-Match: <etag>`，否则 412。"""
    status, photo = GALLERY.delete(filename, request.headers.get("If-Match"))
    if photo is None:
        abort(status)  # 404 资源不存在 / 412 前置条件不满足
    return jsonify({"ok": True, "deleted": photo.filename})

@app.route("/api/album")
def getAlbum():
    return redirect(url_for("gallery"), code=301)

@app.route("/api/trash")
def getTrash():
    return redirect(url_for("gallery"), code=307)


@app.route("/api/teapot")
def teapot():
    return jsonify({"msg": "I'm a teapot, not for coffee."}), 418

@app.get("/__record/<int:code>")
def recordFromNginx(code: int):
    """nginx error_page 内部重定向专用：记录状态码并回碎片。"""
    seq = STATUS_SEQ.get(code)
    if seq is None:
        abort(404)
    STORE.addSeq(seq, FRAGMENTS.get(seq))
    return "", 200, {
        "X-Challenge-Fragments": FRAGMENTS.get(seq, ""),
        "X-Record-Status": str(code),
    }

# https://www.rfc-editor.org/info/rfc6455/#section-4.2.2
_WS_GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11"

def _wsResponse() -> Response:
    headers = {"Upgrade": "websocket", "Connection": "Upgrade"}
    key = request.headers.get("Sec-WebSocket-Key")
    if key:
        headers["Sec-WebSocket-Accept"] = base64.b64encode(
            hashlib.sha1((key + _WS_GUID).encode()).digest()
        ).decode()
    return Response(b"", status=101, headers=headers)

@app.route("/ws")
def websocket():
    if not request.headers.get("Sec-WebSocket-Key"):
        return jsonify({"error": "this endpoint speaks websocket, not HTTP"}), 400
    return _wsResponse()

@app.errorhandler(BadRequest)
def handleBadRequest(error):
    """werkzeug 把 Upgrade: websocket 的握手判成 400，这里改写成 101。"""
    if (request.path == "/ws") and ((request.headers.get("Upgrade") or "").lower() == "websocket"):
        return _wsResponse()
    return error


@app.after_request
def recordStatus(response):
    if request.path.startswith(("/api/", "/static/", "/ws")):
        seq = STATUS_SEQ.get(response.status_code)
        if seq is not None:
            STORE.addSeq(seq, FRAGMENTS.get(seq))
            print("recorded:", response.status_code)
    return response

@app.after_request
def noCacheApi(response):
    if request.path.startswith("/api/"):
        response.headers["Cache-Control"] = "no-store"
    return response


if __name__ == "__main__":
    app.run(debug=True, threaded=False)
