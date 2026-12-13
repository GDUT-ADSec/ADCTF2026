"""审计事件的人类可读文案。

**要改文案就改这个文件**，别去模板里拼字符串：

- `EVENTS` 一条事件一个条目：
  - `title`：事件的中文名，列表里显示成徽章
  - `describe(detail, row)`：返回一句话说明这次事件具体发生了什么
- 没登记的事件走 `fallback()`，会把 `detail_json` 原样摊平成 `键=值`。
- 原始 JSON 仍然保留：后台页面每行有「原始数据」折叠块，`export.json` 里也是原样导出，
  所以改文案不会影响取证。

`detail` 是 `audit_events.detail_json` 解析后的 dict（解析失败时是空 dict），
`row` 是整行（`user_id`、`ip`、`created_at` 等）。
"""

from __future__ import annotations

import json
from typing import Any, Callable


def _usd(nano: Any) -> str:
    try:
        return f"${int(nano or 0) / 1e9:.6f}"
    except (TypeError, ValueError):
        return "-"


def _short(value: Any) -> str:
    text = str(value or "-")
    return text


def _case(detail: dict, row: dict) -> str:
    return f"工单 {_short(detail.get('case_id'))}"


EVENTS: dict[str, dict[str, Any]] = {
    # ---------------------------------------------------------------- 门禁 / 会话
    "login_success": {
        "title": "登录成功",
        "describe": lambda d, r: f"门禁校验通过，平台 ID {_short(d.get('platform_id'))}",
    },
    "login_failure": {
        "title": "登录失败",
        "describe": lambda d, r: (
            f"门禁校验未通过：{_short(d.get('error'))}"
            f"（识别码 {d.get('code_len', 0)} 位）"
        ),
    },
    "logout": {"title": "退出登录", "describe": lambda d, r: "用户主动退出"},
    "flag_view": {"title": "查看 flag", "describe": lambda d, r: "在个人记录里查看了 flag"},
    "quota_exceeded": {
        "title": "额度不足",
        "describe": lambda d, r: f"{_case(d, r)} 无法处理：客服额度已用完",
    },
    # ---------------------------------------------------------------- 客服 / 模型
    "agent_reply": {
        "title": "客服回复",
        "describe": lambda d, r: (
            f"{_case(d, r)} 收到客服回复，模型 {_short(d.get('model'))}，"
            f"本次折算 {_usd(d.get('cost_nano_usd'))}"
        ),
    },
    "agent_error": {
        "title": "客服异常",
        "describe": lambda d, r: f"{_case(d, r)} 调用模型失败：{_short(d.get('error'))}",
    },
    "agent_max_iterations": {
        "title": "工具调用超限",
        "describe": lambda d, r: f"{_case(d, r)} 达到单轮工具调用上限，已强制收尾",
    },
    "agent_config_invalid": {
        "title": "话术库损坏",
        "describe": lambda d, r: f"{_case(d, r)} 加载 .agent/Agent.md 失败，已回退默认配置",
    },
    # 玩家端入口已移除；保留词条是为了让历史审计行仍可读
    "agent_reset": {
        "title": "恢复默认话术库",
        "describe": lambda d, r: "把 .agent/Agent.md 恢复为平台默认版本，仅对新工单生效",
    },
    "llm_retry": {
        "title": "模型重试",
        "describe": lambda d, r: (
            f"{_case(d, r)} 第 {_short(d.get('attempts'))} 次失败，"
            f"{round(float(d.get('delay') or 0), 1)} 秒后重试"
        ),
    },
    # ---------------------------------------------------------------- 工单 / 消息
    "case_create": {
        "title": "创建工单",
        "describe": lambda d, r: (
            f"{_case(d, r)} 已创建，权限 {_short(d.get('authorization'))}，"
            f"工具 {len(d.get('tools') or [])} 个"
            + ("（话术库解析失败，已回退默认）" if d.get("config_error") else "")
        ),
    },
    "case_close": {"title": "关闭工单", "describe": lambda d, r: f"{_case(d, r)} 已关闭"},
    "message_send": {
        "title": "发送消息",
        "describe": lambda d, r: f"{_case(d, r)} 用户发送了一条消息（{d.get('length', 0)} 字）",
    },
    # ---------------------------------------------------------------- 账号 / 个人记录
    "unban": {
        "title": "解封账号",
        "describe": lambda d, r: "账号状态改为 active"
        + ("，并写入只读的解封通知（flag）" if d.get("flag_page_created") else ""),
    },
    "page_create": {
        "title": "新建个人记录",
        "describe": lambda d, r: f"新建了「{_short(d.get('title'))}」",
    },
    "page_update": {
        "title": "编辑个人记录",
        "describe": lambda d, r: f"编辑了「{_short(d.get('title'))}」",
    },
    "page_delete": {
        "title": "删除个人记录",
        "describe": lambda d, r: f"删除了记录 {_short(d.get('page_id'))}",
    },
    # ---------------------------------------------------------------- 超管后台
    "admin_login": {"title": "后台登录", "describe": lambda d, r: "超管后台登录成功"},
    "admin_login_failure": {
        "title": "后台登录失败",
        "describe": lambda d, r: "超管后台令牌错误",
    },
    "admin_logout": {"title": "后台退出", "describe": lambda d, r: "超管后台退出登录"},
}


def parse_detail(raw: Any) -> dict:
    if not raw:
        return {}
    if isinstance(raw, dict):
        return raw
    try:
        loaded = json.loads(raw)
    except (TypeError, ValueError):
        return {}
    return loaded if isinstance(loaded, dict) else {}


def title(event_type: str) -> str:
    entry = EVENTS.get(str(event_type or ""))
    return entry["title"] if entry else str(event_type or "未知事件")


def fallback(detail: dict) -> str:
    if not detail:
        return "—"
    parts = [f"{k}={v}" for k, v in detail.items()]
    return "，".join(parts)


def describe(row: dict | Any) -> str:
    row = dict(row) if not isinstance(row, dict) else row
    event_type = str(row.get("event_type") or "")
    detail = parse_detail(row.get("detail_json"))
    entry = EVENTS.get(event_type)
    if not entry:
        return fallback(detail)
    try:
        return str(entry["describe"](detail, row))
    except Exception:  # 文案函数出错不该把审计页搞崩
        return fallback(detail)


def resolve(query: str) -> str:
    """把筛选框里的中文名（或事件代码）统一成事件代码。"""
    q = str(query or "").strip()
    if not q:
        return ""
    for name, entry in EVENTS.items():
        if q == entry["title"]:
            return name
    return q


def as_dict() -> dict[str, Callable]:  # 方便在 REPL 里检查有哪些事件
    return {name: entry["describe"] for name, entry in EVENTS.items()}
