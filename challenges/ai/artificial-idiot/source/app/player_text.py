"""玩家端的服务端文案。

玩家端文案只有一份：`app/static/i18n/zh-CN.js`。
- 前端（app.js 渲染的视图）通过 `import { t } from "./i18n/index.js"` 取；
- 服务端渲染的页面（错误页等）没法跑 JS，所以在导入时把同一个文件解析成 dict，
  按 key 取文案，Jinja 里用 `{{ tp("error.hint") }}`。

所以改文案永远只改 `zh-CN.js` 一个文件。
"""

from __future__ import annotations

import json
from pathlib import Path

I18N_FILE = Path(__file__).resolve().parent / "static" / "i18n" / "zh-CN.js"

_table: dict[str, str] | None = None


def table() -> dict[str, str]:
    global _table
    if _table is not None:
        return _table
    data: dict[str, str] = {}
    try:
        raw = I18N_FILE.read_text(encoding="utf-8")
        body = raw.split("export default", 1)[1].strip()
        if body.endswith(";"):
            body = body[:-1]
        loaded = json.loads(body)
        if isinstance(loaded, dict):
            data = {str(k): str(v) for k, v in loaded.items()}
    except (OSError, IndexError, ValueError):
        data = {}
    _table = data
    return data


def t(key: str, **kwargs: object) -> str:
    text = table().get(key, key)
    if kwargs:
        try:
            return text.format(**kwargs)
        except (KeyError, IndexError, ValueError):
            return text
    return text
