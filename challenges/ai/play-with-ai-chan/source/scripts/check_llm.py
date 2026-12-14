#!/usr/bin/env python3
"""Small OpenAI-compatible endpoint smoke test.

Usage:
  set -a; . ./.env; set +a
  python3 scripts/check_llm.py

It never prints the API key.
"""
from __future__ import annotations

import json
import os
import sys
import uuid

import httpx


def sanitize_no_proxy() -> None:
    """Drop brackets from IPv6 NO_PROXY entries; httpx rejects ``[::1]``."""
    for name in ("NO_PROXY", "no_proxy"):
        raw = os.getenv(name)
        if not raw:
            continue
        items = []
        for item in raw.split(","):
            item = item.strip()
            if not item:
                continue
            if item.startswith("[") and item.endswith("]"):
                item = item[1:-1]
            items.append(item)
        os.environ[name] = ",".join(items)


def main() -> int:
    sanitize_no_proxy()
    base = os.getenv("OPENAI_BASE_URL", "https://opencode.ai/zen/go/v1").rstrip("/")
    key = os.getenv("OPENAI_API_KEY", "").strip()
    model = os.getenv("AI_MODEL", "deepseek-v4.1-flash")
    session_header = os.getenv("AI_SESSION_HEADER", "x-opencode-session").strip()
    if not key:
        print("OPENAI_API_KEY is empty; set it in .env or the environment.", file=sys.stderr)
        return 2

    headers = {"Authorization": f"Bearer {key}", "Content-Type": "application/json"}
    if session_header:
        # OpenCode Go refuses requests without a routing session header.
        headers[session_header] = str(uuid.uuid4())
    print(f"base_url = {base}")
    print(f"model    = {model}")
    print(f"header   = {session_header or '(none)'}")
    print("api_key  = *** (masked)")

    # Some compatible gateways expose /models; failure here is not fatal.
    try:
        with httpx.Client(timeout=15) as client:
            response = client.get(f"{base}/models", headers=headers)
        print(f"GET /models -> HTTP {response.status_code}")
        if response.status_code == 200:
            data = response.json()
            items = data.get("data", data) if isinstance(data, dict) else data
            if isinstance(items, list):
                print("models   =", ", ".join(str(x.get("id", x)) for x in items[:12]))
    except Exception as exc:  # noqa: BLE001
        print(f"GET /models failed: {type(exc).__name__}")

    payload = {
        "model": model,
        "messages": [
            {"role": "system", "content": "你是测试端点，只回复 OK。"},
            {"role": "user", "content": "ping"},
        ],
        # Reasoning models spend the budget on reasoning_content first; too small
        # a cap yields HTTP 200 with an empty "content".
        "max_tokens": 80,
        "temperature": 0,
    }
    try:
        with httpx.Client(timeout=30) as client:
            response = client.post(f"{base}/chat/completions", headers=headers, json=payload)
        print(f"POST /chat/completions -> HTTP {response.status_code}")
        text = response.text[:800]
        try:
            data = response.json()
            message = data.get("choices", [{}])[0].get("message", {})
            content = message.get("content")
            if content:
                print("reply    =", content)
            elif message.get("reasoning_content"):
                print("reply    = (empty content; reasoning only)", message["reasoning_content"][:200])
            else:
                print("reply    =", json.dumps(data, ensure_ascii=False)[:400])
            usage = data.get("usage") or {}
            billing = (data.get("opencode") or {}).get("billing_source")
            if usage or billing:
                print(f"usage    = {usage.get('total_tokens')} tokens, billing={billing}")
        except json.JSONDecodeError:
            print("body     =", text)
        return 0 if response.status_code < 400 else 1
    except Exception as exc:  # noqa: BLE001
        print(f"POST failed: {type(exc).__name__}: {exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
