#!/usr/bin/env bash
# Local development server.
#
# Uses PORT from .env (or the environment), defaulting to 18080.  Five-digit
# ports only: 8080/8090/4096/3080/3000/9090/7890-7892 are taken on the
# reference host, and 8080 would also clash with the container mapping.
#
# Usage:
#   bash scripts/dev.sh            # 127.0.0.1:$PORT
#   PORT=18081 bash scripts/dev.sh # override
#   HOST=0.0.0.0 bash scripts/dev.sh
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

if [ -f .env ]; then
  set -a
  # shellcheck disable=SC1091
  . ./.env
  set +a
fi

PY="$ROOT/.venv/bin/python"
[ -x "$PY" ] || PY=python3

PORT="${PORT:-18080}"
HOST="${HOST:-127.0.0.1}"

echo "Ai-Chan.aic dev server -> http://$HOST:$PORT"
exec "$PY" -m uvicorn app.main:app --host "$HOST" --port "$PORT" --reload
