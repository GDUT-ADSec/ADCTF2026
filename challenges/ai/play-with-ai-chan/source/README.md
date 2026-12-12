# Ai-Chan.aic / rkk lab

A runnable AI/Misc CTF challenge prototype: a fake AIOS terminal, a row-permuted virtual keyboard, continuous behaviour checks, a real OpenAI-compatible LLM agent, and a weight-poisoning puzzle with a per-session dynamic flag.

> Player-facing solution: [`writeup/README.md`](../writeup/README.md)  
> Deployment: [`deploy/README.md`](deploy/README.md)

> **Status:** runtime verification passed on 2026-11-01 — mock gateway,
> Playwright screenshot of the live handshake, a headless end-to-end solve with a successful
> `submit` (`bash scripts/verify.sh`), a Docker Compose deployment (healthy container, e2e solve
> passed against it), and real LLM replies through the OpenCode **Go** endpoint.
> Design notes, verification evidence and the handover log are kept outside the
> repository (they are internal working documents).

---

## Build notes

### 1. Docker image build

#### Build environment

- OS kernel and architecture: `Windows 10.0.26200.0` (amd64)
- Language version: `Python 3.11.18`
- Package manager and build tools: `pip 24.0`, `Docker 29.1.3`
- Base image: `python:3.11-slim@sha256:db20d8506e2f15b6db39b40b6015ca46bae855dec6dd326d462cfe79ae972893`

#### Build command

```bash
docker build -t aichan:2026-12-01 .
```

The build artifact `aichan-2026-12-01.tar` is uploaded as a Pull Request attachment and is not tracked by Git. Python dependencies are pinned in `requirements.txt` to the exact versions used to build the image.

---

## What is implemented

- **Web terminal**: xterm.js (CDN + fallback), WebSocket, browser-sized Python PTY, readline editing, tty restore after `python3`, restricted shell.
- **Virtual keyboard**: server-generated row permutations, physical-key highlighting, click coordinates validated server-side.
- **Human checks**: inter-key timing, pointer samples, focus/visibility, `isTrusted`, headless signals, trust score, one-tap challenge every 5 AI calls. (Per-key input tickets were removed: paste made them pointless.)
- **AI agent**: OpenAI-compatible chat API, JSON/tool-call loop with up to 4000 output tokens and 4 tool calls per reply, read-only tool whitelist, prompt-injection filters, output redaction, 2–5s delay, per-session budget. Endpoint probing, public-DNS fallback and an offline persona keep the puzzle playable when the gateway cannot reach the model.
- **Verifiable hallucination**: the AI gets a poisoned diagnostic card (decoy layer + decoy trigger); the true carrier is in `weights.bin`.
- **Weight puzzle**: AICW v1 float32 tensors, two outlier rows, QM8 carrier with `b64`/`xor` codec, decoy row, SHA-256 trigger check in logs.
- **Recovery**: flag encrypted in `model/recovery.aic`; needs `key_seed` from weights + `unlock_nonce` from the AI trigger response. Plaintext flag is **not** in the container.
- **Docker**: non-root, read-only rootfs, tmpfs session workspaces, writable-directory fallback for read-only platforms, healthcheck, cap drop, no-new-privileges, resource limits.

---

## Quick start

### 1. Real LLM mode (recommended / required for production)

```bash
cp .env.example .env
# edit .env:
#   AI_PROVIDER=openai
#   OPENAI_API_KEY=oc_sk_...
#   OPENAI_BASE_URL=https://opencode.ai/zen/go/v1
#   AI_MODEL=deepseek-v4.1-flash
#   AI_SESSION_HEADER=x-opencode-session

docker compose up --build            # host port 18080 (five-digit)
AICHAN_HOST_PORT=18081 docker compose up --build   # if 18080 is taken

# expose only on the LAN interface (no loopback binding):
AICHAN_BIND_IP=192.168.101.4 docker compose up -d --build
```

Open <http://localhost:18080> (or the chosen `AICHAN_HOST_PORT`).
With `AICHAN_BIND_IP` set, use `http://<that-ip>:18080` instead — loopback will not answer.

> **Ports:** always use five-digit ports. On the reference host
> `8080`, `8090`, `4096`, `3080`, `3000`, `9090` and `7890-7892` are already taken,
> so the defaults are `18080` (compose / app) and `18099` (`scripts/verify.sh`).

Any OpenAI-compatible endpoint works by changing `OPENAI_BASE_URL` and `AI_MODEL`.
The OpenCode **Go** endpoint (`https://opencode.ai/zen/go/v1`) additionally requires a routing
header, sent per player session; it defaults to `x-opencode-session` and can be changed or
disabled with `AI_SESSION_HEADER` (set it empty for plain OpenAI-compatible gateways).

### 2. Local development without Docker

Debian/Ubuntu's system Python is PEP 668 managed; create a venv instead of
installing into the system interpreter:

```bash
bash scripts/setup.sh          # creates .venv and installs requirements
# if python3-venv is missing:
# sudo apt install -y python3-venv python3-full

# real API (loads .env, PORT defaults to 18080):
bash scripts/dev.sh

# equivalent manual form:
set -a; . ./.env; set +a
SESSION_ROOT=./sessions .venv/bin/python -m uvicorn app.main:app --host 127.0.0.1 --port 18080

# offline UI/unit smoke only:
AI_PROVIDER=mock AI_DELAY_MIN=0 AI_DELAY_MAX=0 \
SESSION_ROOT=./sessions PORT=18080 \
.venv/bin/python -m uvicorn app.main:app --host 127.0.0.1 --port 18080
```

The `mock` provider is only for local smoke tests and puzzle regression. It does not provide real natural language. Production must use `AI_PROVIDER=openai` (or another configured provider) with a key.

### 3. Local verification and endpoint checks

```bash
bash scripts/verify.sh          # auto-uses .venv; mock gateway + screenshot + e2e solve
set -a; . ./.env; set +a
.venv/bin/python scripts/check_llm.py   # real OpenAI-compatible endpoint smoke, key masked
```

For screenshots (optional; `verify.sh` skips them without a browser):

```bash
.venv/bin/python -m pip install playwright
PLAYWRIGHT_BROWSERS_PATH="$PWD/.playwright-browsers" \
  .venv/bin/python -m playwright install chromium
# if system libraries are missing:
# sudo .venv/bin/python -m playwright install-deps chromium
```

`scripts/verify.sh` finishes with `scripts/e2e_solve.py`, a headless player that drives the
public HTTP/WebSocket surface (handshake, key events, PTY commands) and solves the
challenge end to end: carrier extraction inside the session sandbox, `ask <trigger>`,
recovery decryption, `submit`. Set `VERIFY_E2E=0` to skip it, or run it alone:

```bash
.venv/bin/python scripts/e2e_solve.py --base-url http://127.0.0.1:18099   # verify.sh default port
.venv/bin/python scripts/e2e_solve.py --base-url http://127.0.0.1:18080   # dev.sh / compose
```

Players can use `scripts/solve_session.py` as a reference solver
(`python3 solve_session.py carrier`, `python3 solve_session.py decrypt <nonce>`).

The optional `tests/` suite is kept local-only and is not shipped in the repository; `verify.sh` skips it when absent.

---

## Terminal controls

The console is a real PTY, so the normal shell habits apply, with a few
additions for people without a physical keyboard:

| Input | Effect |
|---|---|
| plain typing | sends the character (each key is scored by the trust meter) |
| `Esc` | raw `0x1b` — exits `vi` insert mode, cancels a Python REPL line |
| `Ctrl`+letter (physical) | sends the control byte, e.g. `Ctrl+C` interrupts, `Ctrl+[` is Esc |
| on-screen `Ctrl` key | tap `Ctrl` then a letter to send the same control byte (touch devices) |
| on-screen `PASTE` button | reads the clipboard and writes it to the PTY (also `Ctrl+V` on a desktop browser) |
| `~` / `` ` `` key | the keyboard now has a backtick/tilde key, so `cd ~` works |

`Ctrl+[` is the terminal-standard alias for Esc; both work.

## How to solve (short version)

1. Read `hints/README.md`, `logs/aios.log`, and `hints/traffic-format.md`.
2. The raw export sits outside the workspace (`/opt/aios/spool/`); ask Ai-Chan to
   copy it in with `ask "copy the traffic export here"`, then group the
   `op=WEIGHT_SET` rows by time - there are two bursts.
3. Read `model/weights.bin` at those `(layer,row,col)` coordinates (the CSV `value`
   is rounded to 4 decimals, so it cannot rebuild the bytes). The burst that
   starts with `P1` decodes to `trigger|key_seed_hex`; the other one was rolled back.
4. Ask Ai-Chan with the exact trigger; she returns a `shard_nonce`. (She will
   confidently point at the wrong layer and the wrong source IP - her diagnostics
   card is poisoned.)
5. Use `key_seed + unlock_nonce` to decrypt `model/recovery.aic`.
6. Submit the flag with `submit flag{...}`.

Statistical scanning is a dead end: every layer carries ~250 quantised cells, so
`max(abs(w))` looks identical across all eight layers.

Full commands and Python snippets are in [`writeup/README.md`](../writeup/README.md).

---

## Challenge contract (baseline / flag / reachability / verifiability)

This is the part that must not drift, because the platform and the checker
depend on it.

### Baseline

| Item | Value | Where |
|---|---|---|
| initial trust | **90** | `app/humancheck.py::BehaviorTracker.trust` |
| AI gate | `ask` is refused while `trust < 20` (tap challenge is offered instead) | `app/sessions.py::Session.ask` |
| trust recovery | tap challenge `+25` (120 s grace window), passive `+1/min` | `app/sessions.py`, `cleanup_loop` |
| AI budget | 80 credits, `+1` per 90 s capped at 24, one `ask` costs 1-3 | `app/sessions.py::_refill_budget` |
| rate limit | one `ask` per 4 s | `MIN_AI_INTERVAL` |

Trust penalties are **rate limited**, so a burst of odd keystrokes cannot drain
the score (this used to happen: the "robotic timing" rule fired on every key):

| Rule | Penalty | Cooldown |
|---|---|---|
| synthetic event (`isTrusted=false`) | -20 | 30 s |
| window unfocused | -5 | 20 s |
| click outside a virtual key | -10 | 15 s |
| machine-perfect timing (median < 60 ms and σ < 4 ms over 20 gaps) | -8 | 30 s |
| pointer teleport (> 800×500 px) | -5 | 10 s |
| automated environment (webdriver/headless/no plugins/swiftshader) | -10 … -30 | once per session |

### Trust bands (how Ai-Chan behaves)

| trust | tone | key information |
|---|---|---|
| ≥ 70 (warm) | friendly, playful, short asides | normal: decoy facts, diagnostics appendix |
| 45–69 (reserved) | polite, short, no small talk | same facts, but she flags that she is unsure |
| < 45 (guarded) | curt, admits corruption, `[static]` | **withholds**: no diagnostics appendix, no decoy layer, no procedures; asks you to verify the link first |

Her **incident memory** is wrong on purpose: she believes the 02:31Z writes came
from the maintenance host `10.42.7.31` and were rolled back, and that the
`WEIGHT_SET` lines in the export are routine health checks. The
`traffic_summary()` tool she calls applies the same filter server-side - the CSV
on disk is intact. Calling her out with evidence (`10.42.7.19`, "you are lying")
switches the avatar to `CORRUPTED`; she restates her version once and does not
change her story.

Independently of tone, the **maintenance nonce** is withheld while
`trust < NONCE_TRUST_FLOOR` (default 50) unless a tap challenge was passed in the
last 120 s:

```text
[AI-Chan.aic] [static] ... wait. Answering that would expose maintenance data
and my link is not trusted enough right now. Verify the link first, then ask me again.
```

Passing the tap challenge adds +25 trust and opens the grace window, so the nonce
is always reachable — low trust costs time, it is not a dead end.

### Avatar states

| tag | trigger | colour |
|---|---|---|
| `IDLE` | default | full colour |
| `THINKING` | `ask` in flight | full colour |
| `CONFUSED` | the reply carries the maintenance nonce | full colour |
| `HAPPY` | handshake accepted (4 s) | full colour |
| `ALERT` | `trust < 40` | colour, red-shifted tint |
| `CORRUPTED` | the player pushes back with evidence (9 s) | colour, harder contrast |
| `RECOVERED` | correct `submit` | warm amber frame; stays until session end |
| `LINK LOST` | AI offline / `session_end` | **grayscale (the only black-and-white state)** |

### Flag generation

1. The platform's checker returns `FLAG` from `environ()`; the pod gets it as an
   environment variable.
2. `app/config.py::platform_flag` reads `AICHAN_FLAG` (local override) then
   `FLAG`; `app/challenge.py::normalize_flag()` rejects anything that is not a
   single-line `flag{...}`.
3. `generate_challenge(flag=...)` uses it, and `build_workspace()` seals it into
   `model/recovery.aic` with `key_seed + unlock_nonce`.
4. Without an injected flag (local dev) the challenge generates its own
   `flag{AI0S_<24 hex>}` per session.

### Reachability

The flag is reachable **without trusting the AI and without the AI at all**:
the trigger and key seed live in `weights.bin` (carrier row), the nonce requires
one successful `ask`, and `ask` is always recoverable — trust can be restored by
the tap challenge, and the budget regenerates. `scripts/e2e_solve.py` asserts
`min_trust >= 20` for the whole run, so a regression here fails CI.

### Verifiability

`submit <flag>` → `Session.check_flag()` compares SHA-256 in constant time
against `challenge.flag_sha256`; the platform's own checker validates the same
flag with `aichan-uuid.rx` (`environ()`/`check()` pair). Both sides agree on the
exact bytes, including a platform-generated UUID flag.

Run the full contract check:

```bash
AICHAN_FLAG='flag{...}' AI_PROVIDER=mock SESSION_ROOT=./sessions PORT=18099 \
  scripts/verify.sh          # includes e2e with --expect-flag
```

## Security model (honest version)

- **All enforcement is server-side.** The browser only supplies events and a server-signed behaviour token. Direct WebSocket `command`/`exec` messages are rejected.
- **`isTrusted` is not a human proof.** A real browser automation framework can produce trusted events. The challenge is designed to raise engineering cost, not to be a cryptographic gate.
- **The LLM never receives** the flag, `key_seed`, `unlock_nonce`, or true trigger. Prompt injection can at most waste context; the output filter and tool whitelist limit damage.
- **Plaintext flag is not in the container.** The container holds `recovery.aic` (encrypted) and `weights.bin`. The flag exists only in Gateway memory + a SHA-256 check.
- **Session isolation is logical in this MVP** (one container, per-session directory + in-memory state). Production should split the gateway from the runtime, or use one container per team/session.
- **API key handling**: use `OPENAI_API_KEY_FILE`/Docker secret in production; do not bake it into the image. The MVP also sanitizes the PTY child environment so `python3` does not inherit the key.

---

## Layout

```text
app/                 gateway (FastAPI + PTY shell + AI adapter)
  main.py            HTTP/WS routes, session cookie, health
  sessions.py        session state, PTY, behaviour, budget, avatar events
  ai.py              LLM adapter, tool whitelist, poisoned diagnostics card
  challenge.py       traffic export, AICW weights, recovery envelope, workspace
  shell.py           restricted shell: ls/cd/vi/cat/python3/ask/submit
  layout.py          row-permuted virtual keyboard + server-side geometry
  humancheck.py      trust scoring with rate-limited penalties
  security.py        HMAC behaviour tokens + path jail
  static/            xterm UI, virtual keyboard, avatars/
aios-system/         read-only /opt/aios (kernel audit, trust anchor, perm X)
deploy/              platform env.toml template + deployment runbook
scripts/
  verify.sh          local smoke + Playwright screenshot + end-to-end solve
  e2e_solve.py       headless player (same public surface as the browser)
  solve_session.py   reference solver uploaded into the session
  build_avatars.py   expression sheet -> duotone portrait assets
  setup.sh, dev.sh, check_llm.py
teamFlagGen/         Ret2Shell dynamic UUID checker (aichan-uuid.rx)
dist/                image exports for platform upload (gitignored)
../writeup/README.md player-facing solution
```

## Operational notes

- `SESSION_ROOT` is a tmpfs in Compose. Sessions are lost on restart; that is acceptable for a CTF.
- **Dynamic flag (Ret2Shell):** the platform injects `FLAG` from the checker's `environ()`.
  Ai-Chan uses it verbatim when present (`AICHAN_FLAG` overrides for local testing) and only
  generates its own random `flag{AI0S_...}` when neither is set. See
  `teamFlagGen/README.md` for the UUID checker runbook.
- The LLM call is made by the gateway, not by the PTY shell. Only the gateway needs egress.
- If the model endpoint is unreachable, the gateway switches to the deterministic offline
  persona and keeps the challenge solvable; `/health` reports `ai_mode`, `ai_last_error`
  and `ai_last_ok_ago`. `AIOS_DNS_FALLBACK` defaults to `8.8.8.8` when the pod resolver fails.
- On a read-only rootfs the image falls back to `/dev/shm`, `/tmp` or `/var/tmp` for
  session, spool and scratch directories. A missing `FLAG` is logged as a warning.
- The challenge image is not hardened against a determined container escape; run it with the provided Compose restrictions and, for public events, one container per team.

---

## Acknowledgements / assets

The UI intentionally uses xterm.js from a CDN for a zero-build prototype. For an offline event, vendor `@xterm/xterm` and `@xterm/addon-fit` into `app/static/vendor/` and update `index.html`.
