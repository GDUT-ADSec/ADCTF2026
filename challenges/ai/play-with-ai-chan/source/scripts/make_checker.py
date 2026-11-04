#!/usr/bin/env python3
"""Render the deployable Ret2Shell checker with the model key injected.

The repository keeps the checker template with an empty ``OPENAI_API_KEY``.
This script fills it from ``.env`` and writes a copy under ``deploy/checker/``
(gitignored) that you upload to the platform's checker folder.

Usage:
    python scripts/make_checker.py            # -> deploy/checker/aichan-uuid.rx
    python scripts/make_checker.py --check    # only validate the template
"""
from __future__ import annotations

import argparse
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TEMPLATE = ROOT / "teamFlagGen" / "aichan-uuid.rx"
DEFAULT_OUT = ROOT / "deploy" / "checker" / "aichan-uuid.rx"

PLACEHOLDER = 'const OPENAI_API_KEY = "";'


def read_env_key(path: Path = ROOT / ".env") -> str:
    for line in path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if line.startswith("OPENAI_API_KEY="):
            return line.split("=", 1)[1].strip().strip('"').strip("'")
    return ""


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--template", type=Path, default=TEMPLATE)
    parser.add_argument("--out", type=Path, default=DEFAULT_OUT)
    parser.add_argument("--check", action="store_true", help="do not write anything")
    args = parser.parse_args(argv)

    source = args.template.read_text(encoding="utf-8")
    if PLACEHOLDER not in source:
        print(f"placeholder not found in {args.template}", file=sys.stderr)
        return 2

    key = read_env_key()
    if not key:
        print("OPENAI_API_KEY missing from .env", file=sys.stderr)
        return 2
    if args.check:
        print(f"template OK, key present ({len(key)} chars)")
        return 0

    rendered = source.replace(PLACEHOLDER, f'const OPENAI_API_KEY = "{key}";')
    if key in rendered and PLACEHOLDER not in rendered:
        pass
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(rendered, encoding="utf-8")
    print(f"wrote {args.out} ({len(rendered)} bytes, key injected)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
