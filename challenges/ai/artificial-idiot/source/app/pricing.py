"""OpenDesign token pricing and the per-user virtual budget.

Prices are USD per 1M tokens.  The ledger stores integer nano-USD:
``$1 / 1M tokens = 1000 nano-USD / token``.
"""

from __future__ import annotations

import re

PRICE_VERSION = "opendesign-2026-11-08"

# model -> USD per 1M tokens
MODEL_PRICES_USD_PER_M: dict[str, dict[str, float]] = {
    "deepseek-v4.1-flash": {"input": 0.30, "output": 1.20, "cache_read": 0.006, "cache_write": 0.0},
    "deepseek-v4.1-flash-eco": {"input": 0.30, "output": 1.20, "cache_read": 0.006, "cache_write": 0.0},
    "deepseek-v4-flash": {"input": 0.44, "output": 1.32, "cache_read": 0.014, "cache_write": 0.0},
    "deepseek-v4-flash-vision-exp": {"input": 0.44, "output": 1.32, "cache_read": 0.014, "cache_write": 0.0},
    "deepseek-v4-pro": {"input": 1.32, "output": 3.96, "cache_read": 0.044, "cache_write": 0.0},
}

DEFAULT_LIMIT_NANO_USD = 5_000_000_000
NANO_PER_USD = 1_000_000_000


def normalize_model(model: str | None) -> str | None:
    m = (model or "").strip().lower()
    if not m:
        return None
    if m in MODEL_PRICES_USD_PER_M:
        return m
    # Order matters: the vision/eco variants must be checked before the
    # generic flash variants.
    if "v4.1-flash-eco" in m or "v4-1-flash-eco" in m:
        return "deepseek-v4.1-flash-eco"
    if "v4.1-flash" in m or "v4-1-flash" in m:
        return "deepseek-v4.1-flash"
    if "vision-exp" in m or "v4-flash-vision" in m:
        return "deepseek-v4-flash-vision-exp"
    if "v4-pro" in m:
        return "deepseek-v4-pro"
    if "v4-flash" in m:
        return "deepseek-v4-flash"
    return None


def price_nano_per_token(model: str | None) -> dict[str, int] | None:
    key = normalize_model(model)
    if key is None:
        return None
    usd = MODEL_PRICES_USD_PER_M[key]
    return {
        "input": int(round(usd["input"] * 1000)),
        "output": int(round(usd["output"] * 1000)),
        "cache_read": int(round(usd["cache_read"] * 1000)),
        "cache_write": int(round(usd["cache_write"] * 1000)),
    }


def quote(
    model: str | None,
    input_tokens: int,
    cache_read_tokens: int,
    cache_write_tokens: int,
    output_tokens: int,
) -> dict:
    key = normalize_model(model)
    price = price_nano_per_token(key)
    if price is None:
        return {"priced": False, "price_key": "", "cost_nano_usd": 0}
    cost = (
        max(0, int(input_tokens)) * price["input"]
        + max(0, int(cache_read_tokens)) * price["cache_read"]
        + max(0, int(cache_write_tokens)) * price["cache_write"]
        + max(0, int(output_tokens)) * price["output"]
    )
    return {"priced": True, "price_key": key or "", "cost_nano_usd": int(cost)}


def estimate_tokens(text: str) -> int:
    """Conservative pre-flight estimate.

    The official heuristic is ~0.3 token/English char and ~0.6 token/Chinese
    char.  Using one token per character over-estimates, which is the safe
    direction for a reservation; the actual API usage settles the ledger.
    """
    return max(1, len(text or ""))


def reserve_nano_usd(model: str | None, prompt_text: str, max_tokens: int) -> int:
    price = price_nano_per_token(model)
    if price is None:
        return 0
    return estimate_tokens(prompt_text) * price["input"] + max(0, int(max_tokens)) * price["output"]


def nano_to_usd(nano: int | None) -> float:
    return (nano or 0) / NANO_PER_USD


def format_usd(nano: int | None) -> str:
    return f"${nano_to_usd(nano):.6f}"


def extract_fenced(text: str) -> str:
    """Small helper used by the admin to show prices without importing Flask."""
    return re.sub(r"\s+", " ", text or "").strip()
