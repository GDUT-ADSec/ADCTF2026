# teamFlagGen — Ret2Shell per-team flag checker

`half-dynamic-judge.rx` generates a **per-team** flag (`environ`) and validates it (`check`)
without XXTEA, without leet stego, and without Python.

## Status

- ✅ **Executed and verified** with `ret2script 1.8.10` (the exact runner the platform
  uses), built locally with `cargo install ret2script`.
- ✅ `environ` produces a deterministic per-team flag; `check` handles all five paths
  below; the compiler reports **zero warnings** (important because publishing runs a
  checker lint).
- ✅ Cross-team cheat detection is implemented (returns the audit object).

```
environ          -> flag{AI0S_half_dynamic-114514-<64 hex>}
check (own flag) -> Correct = true
check (team 999's valid flag) -> Correct = false, Audit = Some({peer_team: 999, reason: ...})
check (forged tag)            -> Correct = false, Audit = None
check (flag{abc})             -> Correct = false, Audit = None
check (ctf{abc})              -> Correct = false, "Wrong format! flag should be flag{...}"
```

## Why the old script was dropped

The previous attempt (now deleted; summary kept below) cannot work on the current platform:

| Problem | Reality |
|---|---|
| `audit::encode(...)` / `audit::decode(...)` | Do not exist. `ret2api::audit` provides `LeetStego`, `UUIDStego`, `encrypt_raw`, `decrypt_raw` (XXTEA). |
| `content[24..]` | Hard-coded offset; breaks on any shorter flag. |
| `team.name.unwrap()` | Panics when the team has no name (`team.name: Option<String>`). |
| `MAX_ID` range check | Rejects valid large ids. |
| 64-bit seed in a leet template | Entropy runs out on long templates. |
| A Python XXTEA/leet helper | Not used by the platform at all; `.rx` runs in Rune. |

## API facts that shaped the design

From `ret2script` ([source](https://docs.rs/crate/ret2script/latest/source/src/),
[modules](https://docs.rs/ret2script/latest/ret2script/modules/index.html)):

- `check(bucket, user, team, submission)` → `Ok((bool, String, Option<Object>))`
- `environ(bucket, user, team)` → `Ok(#{ ENV: "value", ... })`
- `user`: `id: i64`, `account: String`, `institute_id: Option<i64>`
- `team`: `id: Option<i64>`, `name: Option<String>`, `institute_id: Option<i64>`, `token: Option<String>`
- `submission`: `id`, `user_id`, `team_id`, `challenge_id`, `content: String`

| Module | What it actually is |
|---|---|
| `ret2api::bucket` | **Read-only filesystem view**: `bucket.open(path)`, `bucket.list(path)`, `bucket.mapped(path, request_id)`, then `file.get_str()` / `file.get_bytes()`. **No `set`/`get` KV semantics** — so a "bucket KV" flag store is not possible. |
| `ret2api::crypto` | `Hash::sha256sum_str`, `Hash::sha256sum`, `Hmac::hmac_sha256_sign/verify`, `AesGcm`, `Rng`, `Nanoid` |
| `ret2api::utils` | `Flag::new/parse/prefix/content/with_prefix/with_content/to_string`, `hex2bytes`, `bytes2hex`, `str2bytes`, `bytes2str`, `lower`, `upper` |
| `ret2api::audit` | `LeetStego::new(key).leet(template, i64)` / `.unleet(...)`, `UUIDStego`, `encrypt_raw`/`decrypt_raw` |
| `ret2api::regex` | regex helpers |

The docs also confirm the checker folder is **admin-only** for players
(`folder=checker` is rejected for normal callers), so a secret constant inside the
`.rx` is not exposed to contestants.

## Flag format

```
flag{AI0S_half_dynamic-<subject_id>-<sha256_hex>}
        └── static half ──┘  └─ id ─┘  └ 64 hex ┘
```

`STATIC_HALF` must not contain `-`: the checker parses the content as `STATIC-ID-TAG`.

- `subject_id` = `team.id` when the challenge is team-scoped, otherwise `user.id`
- `sha256_hex` = `sha256("ret2shell-teamflag-v1|<SECRET>|<subject_id>")`
- Same team → same flag, across restarts and instances (deterministic).
- Different team → completely different tail.

Change `SECRET` before the event. Rotating it invalidates every issued flag.

## How to test before deploying

```bash
cargo install ret2script          # provides the same runner the platform uses

# generate the env (CLI fixture: user 3307, team 114514)
ret2script environ ./half-dynamic-judge.rx
# -> Result: {"FLAG": "flag{AI0S-half-dynamic-114514-<64 hex>}"}

# then check with that exact flag
ret2script check ./half-dynamic-judge.rx --flag 'flag{AI0S-half-dynamic-114514-<64 hex>}'
# -> Correct = true
```

Also worth running once with a *wrong* team id in the flag and with a malformed
flag (`flag{abc}`), to confirm you get `Incorrect!` instead of a runtime error.

## Dynamic modes: leet / uuid presets

The platform ships two preset checkers (`dynamic-leet.rx`, `dynamic-uuid.rx`); see
[`PRESETS.md`](PRESETS.md) for the full runbook and the verified outputs.

- `dynamic-leet.rx` — flag looks like a leet phrase, `environ` is deterministic.
- `dynamic-uuid.rx` — flag looks like `flag{<uuid>}`; `environ` returns a **new** UUID on
  every call (random salt) while every earlier one stays valid.
- `aichan-uuid.rx` — the uuid preset adapted for Ai-Chan: fresh keys, case-insensitive
  matching, no `team.name.unwrap()`. **Deploy this one if you pick uuid.**

App side: when the platform injects `FLAG` (the `environ()` return value), Ai-Chan uses it
verbatim; `AICHAN_FLAG` overrides it for local testing, and the game only falls back to its
own random `flag{AI0S_...}` when neither is set (`app/config.py::platform_flag`).

## Deployment

1. Put `half-dynamic-judge.rx` in the challenge's `checker/` folder.
2. Enable the dynamic environment (`environ`) so the platform injects `FLAG` into the
   challenge instance for each team.
3. Players read the flag inside the instance; submission is checked by `check`.
4. Keep `SECRET` only in this file (checker folder), never in `static/`.

## How cross-team detection works

`check` first compares against the current team's flag. If that fails it parses the
submitted content as `STATIC-ID-TAG` and **recomputes** the tag for the embedded id:

- tag does not verify → `Incorrect!`, no audit (forged/corrupted);
- tag verifies but `id != current team` → `Incorrect!` plus
  `Some(#{peer_team: id, reason: "<team> submitted team <id>'s flag"})`, which the
  platform records in the audit log.

## Open items

1. **Native per-team flag** — the public docs do not clearly state whether the challenge
   config can generate per-team flags without a checker. If it can, prefer it and drop
   this script entirely.
2. Nothing else is pending; the old Python helper and the broken checker have been removed.
