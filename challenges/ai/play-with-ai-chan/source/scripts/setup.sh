#!/usr/bin/env bash
# Create a local virtualenv and install the MVP dependencies.
# Debian/Ubuntu users may need: sudo apt install -y python3-venv python3-full
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

python3 -m venv .venv
.venv/bin/python -m pip install --upgrade pip
.venv/bin/python -m pip install -r requirements.txt

echo
echo "ready. run:"
echo "  bash scripts/verify.sh"
echo "  .venv/bin/python scripts/check_llm.py"
