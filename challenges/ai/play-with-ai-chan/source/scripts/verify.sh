#!/usr/bin/env bash
# Local verification for the Ai-Chan.aic MVP.
# Usage:
#   python3 -m venv .venv
#   .venv/bin/python -m pip install -r requirements.txt
#   bash scripts/verify.sh
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

if [ -n "${PYTHON_BIN:-}" ]; then
  PY="$PYTHON_BIN"
elif [ -x "$ROOT/.venv/bin/python" ]; then
  PY="$ROOT/.venv/bin/python"
else
  PY="python3"
fi

echo "== python =="
"$PY" --version

echo "== tests =="
if [ -d "$ROOT/tests" ] && [ -n "$(find "$ROOT/tests" -maxdepth 1 -name 'test_*.py' -print -quit)" ]; then
  "$PY" -m pytest -q
else
  echo "tests/ not present (kept local-only); skipping pytest"
fi

echo "== mock gateway health =="
export AI_PROVIDER=mock
export AI_DELAY_MIN=0
export AI_DELAY_MAX=0
export SESSION_ROOT="$ROOT/sessions"
export VERIFY_DELAY=1
# Five-digit ports only (8080/8090/4096/3080/3000/9090/7890-7892 are taken).
PORT="${VERIFY_PORT:-18099}"
export PORT
BASE_URL="http://127.0.0.1:$PORT"
export BASE_URL
SHOT="$ROOT/screenshots/handshake.png"
export SHOT
# Inject a platform-style flag so the end-to-end run also proves that
# environ() -> FLAG -> recovery.aic -> submit is the same flag.
export AICHAN_FLAG="${AICHAN_FLAG:-flag{$(python3 -c 'import uuid;print(uuid.uuid4())')}}"
export EXPECT_FLAG="$AICHAN_FLAG"
rm -rf "$SESSION_ROOT"
mkdir -p "$SESSION_ROOT"

"$PY" -m uvicorn app.main:app --host 127.0.0.1 --port "$PORT" > /tmp/aichan-uvicorn.log 2>&1 &
PID=$!
trap 'kill "$PID" 2>/dev/null || true' EXIT

READY=0
for _ in $(seq 1 30); do
  if curl -sf "$BASE_URL/health" >/tmp/aichan-health.json; then
    READY=1
    break
  fi
  sleep 1
done
if [ "$READY" != "1" ]; then
  echo "gateway did not become healthy; log follows:" >&2
  cat /tmp/aichan-uvicorn.log >&2 || true
  exit 1
fi

cat /tmp/aichan-health.json
echo
curl -sf -c /tmp/aichan-cookies.txt "$BASE_URL/" >/tmp/aichan-index.html
grep -q "Ai-Chan.aic" /tmp/aichan-index.html
echo "index OK"

echo "== screenshots (optional) =="
mkdir -p "$ROOT/screenshots"
# Only remove the screenshot this script regenerates; keep curated evidence.
rm -f "$ROOT/screenshots/handshake.png"
# Keep browser downloads inside the workspace when present (sandbox-friendly).
if [ -d "$ROOT/.playwright-browsers" ]; then
  export PLAYWRIGHT_BROWSERS_PATH="$ROOT/.playwright-browsers"
fi
if "$PY" -c "import playwright" 2>/dev/null; then
  "$PY" - <<'PY'
import os
from playwright.sync_api import sync_playwright

base_url = os.environ["BASE_URL"]
shot = os.environ["SHOT"]
with sync_playwright() as p:
    browser = p.chromium.launch()
    page = browser.new_page(viewport={"width": 1440, "height": 900})
    page.goto(base_url + "/?verify=1", wait_until="domcontentloaded")
    # Wait for the WebSocket hello + layout render.
    page.wait_for_selector(".key", timeout=10000)
    phrase = page.locator("#phrase").inner_text().strip()
    if len(phrase) < 8:
        phrase = page.locator("#overlay-phrase").inner_text().strip()
    if len(phrase) < 8:
        raise RuntimeError("handshake phrase not rendered")
    print("typing handshake:", phrase)
    page.keyboard.type(phrase, delay=45)
    page.wait_for_function(
        "document.getElementById('overlay').classList.contains('hidden')",
        timeout=10000,
    )
    page.wait_for_timeout(1200)
    # Exercise the terminal after entry so the screenshot shows real output.
    page.keyboard.type("help", delay=45)
    page.keyboard.press("Enter")
    page.wait_for_timeout(1200)
    page.screenshot(path=shot, full_page=True)
    browser.close()
PY
elif command -v chromium >/dev/null 2>&1; then
  chromium --headless=new --no-sandbox --disable-gpu --hide-scrollbars \
    --virtual-time-budget=5000 --window-size=1440,900 \
    --screenshot="$SHOT" "$BASE_URL/?verify=1" || true
elif command -v chromium-browser >/dev/null 2>&1; then
  chromium-browser --headless=new --no-sandbox --disable-gpu --hide-scrollbars \
    --virtual-time-budget=5000 --window-size=1440,900 \
    --screenshot="$SHOT" "$BASE_URL/?verify=1" || true
elif command -v google-chrome >/dev/null 2>&1; then
  google-chrome --headless=new --no-sandbox --disable-gpu --hide-scrollbars \
    --virtual-time-budget=5000 --window-size=1440,900 \
    --screenshot="$SHOT" "$BASE_URL/?verify=1" || true
elif command -v firefox >/dev/null 2>&1; then
  firefox --headless --window-size=1440,900 --virtual-time-budget=10000 \
    --screenshot "$SHOT" "$BASE_URL/?verify=1" || true
elif command -v firefox-esr >/dev/null 2>&1; then
  firefox-esr --headless --window-size=1440,900 --virtual-time-budget=10000 \
    --screenshot "$SHOT" "$BASE_URL/?verify=1" || true
else
  echo "no headless browser found; skipping screenshots"
  echo "install with: .venv/bin/python -m pip install playwright"
  echo "             .venv/bin/python -m playwright install chromium"
fi

if [ ! -s "$SHOT" ]; then
  # Firefox/Chromium versions differ in how they resolve --screenshot paths.
  FOUND="$(find "$ROOT" -maxdepth 3 \( -iname 'handshake*.png' -o -iname '*screenshot*.png' \) -print -quit || true)"
  if [ -n "$FOUND" ]; then
    SHOT="$FOUND"
  fi
fi

if [ -s "$SHOT" ]; then
  echo "screenshot OK: $SHOT ($(stat -c%s "$SHOT") bytes)"
else
  echo "screenshot NOT created: $SHOT"
  echo "try: .venv/bin/python -m pip install playwright && .venv/bin/python -m playwright install chromium"
  exit 2
fi

echo "== end-to-end solve =="
# Drives the public WS/HTTP surface like the browser and proves the challenge
# is solvable: handshake -> terminal -> carrier -> ask trigger -> decrypt -> submit.
if [ "${VERIFY_E2E:-1}" = "1" ]; then
  "$PY" scripts/e2e_solve.py --base-url "$BASE_URL" --expect-flag "$EXPECT_FLAG"
else
  echo "skipped (VERIFY_E2E=0)"
fi

echo "done"
