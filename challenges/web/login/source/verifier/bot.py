import os
from urllib.parse import urlparse

from flask import Flask, jsonify, request
from playwright.sync_api import sync_playwright

app = Flask(__name__)

# 验证器实际加载的靶场内部地址。
# 平台（ret2shell）会把两个镜像放进同一个 Pod，共享网络命名空间，
# 因此用 127.0.0.1 访问靶场的 80 端口；docker-compose 里则通过环境变量覆盖为 http://challenge。
TARGET_BASE = os.environ.get("TARGET_BASE", "http://127.0.0.1:80")
# 验证成功返回的 flag（比赛时可改成正式 flag）
FLAG = os.environ.get("FLAG", "flag{sso_reflected_xss}")
# 要求弹窗显示的内容（alert 的参数必须等于该值）
ALERT_CONTENT = os.environ.get("ALERT_CONTENT", "ADCTF2026")
# 页面加载后等待 alert 弹出的时间（毫秒）
WAIT_MS = int(os.environ.get("WAIT_MS", "2000"))


def resolve_target(raw):
    """把选手提交的内容解析成验证器实际要访问的 URL。

    只接受两类输入：
      1. 完整 URL（http/https）——只取其中的 path 和 query，
         域名/端口不校验：平台每次开启环境的子域名/端口可能不同，
         而验证器实际访问的是容器内部地址 TARGET_BASE，与外部地址无关；
      2. 以 / 开头的路径（默认指向靶场内部）。
    返回 (target_url, err_msg)。
    """
    raw = (raw or "").strip()
    if not raw:
        return None, "提交内容不能为空"

    if raw.startswith("http://") or raw.startswith("https://"):
        parsed = urlparse(raw)
        path = parsed.path or "/"
        query = ("?" + parsed.query) if parsed.query else ""
        return TARGET_BASE + path + query, None

    if raw.startswith("/"):
        return TARGET_BASE + raw, None

    return None, "请提交完整 URL（http://...）或以 / 开头的路径"


@app.route("/")
def index():
    # 简单的自测页面，方便不接平台时人工验证
    return """
<!doctype html>
<html lang="zh">
<head>
<meta charset="utf-8">
<title>XSS 自动验证器</title>
<style>
body{font-family:system-ui,sans-serif;max-width:680px;margin:40px auto}
input[type=text]{width:100%;padding:8px;box-sizing:border-box;font-family:monospace}
button{margin-top:8px;padding:8px 16px}
pre{margin-top:16px;background:#f5f5f5;padding:12px;white-space:pre-wrap;font-family:monospace}
</style>
</head>
<body>
<h2>XSS 自动验证器</h2>
<p>提交能在靶场上触发弹窗、且弹窗内容为 <code>ADCTF2026</code> 的完整 URL（注意对 payload 做 URL 编码）。</p>
<input type="text" id="url" placeholder="http://localhost:8080/...">
<button onclick="check()">验证</button>
<pre id="result"></pre>
<script>
async function check() {
  const url = document.getElementById('url').value;
  const res = await fetch('/check', {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({url})
  });
  const data = await res.json();
  document.getElementById('result').textContent = JSON.stringify(data, null, 2);
}
</script>
</body>
</html>
"""


@app.route("/check", methods=["POST"])
def check():
    data = request.get_json(silent=True) or {}
    submitted = (data.get("url") or data.get("path") or "").strip()

    target_url, err = resolve_target(submitted)
    if err:
        return jsonify({"solved": False, "msg": err}), 400

    solved = False
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page()

        def on_dialog(dialog):
            nonlocal solved
            # 弹窗内容必须为指定值才算通过
            if dialog.message.strip() == ALERT_CONTENT:
                solved = True
            dialog.accept()

        page.on("dialog", on_dialog)
        try:
            page.goto(target_url, wait_until="domcontentloaded", timeout=10000)
            page.wait_for_timeout(WAIT_MS)
        except Exception:
            # 页面加载异常不影响判定：只要期间弹出过指定内容即视为成功
            pass
        browser.close()

    if solved:
        return jsonify({"solved": True, "flag": FLAG})
    return jsonify({"solved": False, "msg": "未检测到内容为 " + ALERT_CONTENT + " 的弹窗"})


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000)
