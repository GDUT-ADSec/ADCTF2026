# teamFlagGen — Ret2Shell dynamic UUID checker

`aichan-uuid.rx` is the checker used by Ai-Chan.aic. It is adapted from the
platform's `dynamic-uuid.rx` preset and is the only checker kept in this
directory.

## Flag format

```
flag{<uuid>}
```

Example:

```
flag{78042847-b1ba-1a9a-5fb8-6f97608b8623}
```

The team id is hidden inside the UUID. `check()` decodes it with
`audit::decode_uuid()`, and `environ()` calls `audit::encode_uuid()` to produce
a fresh UUID for every container start. Every previously issued UUID for the
same team remains valid because the checker validates the embedded team id,
not a stored string.

## Behaviour

- Team-scoped challenge: use `team.id` as the subject id.
- User-scoped challenge: fall back to `user.id`.
- Submissions are lowercased before decoding, so UUIDs are case-insensitive.
- A valid flag for another team returns `Incorrect!` with an audit object
  containing `peer_team`, `reason`.
- Malformed flags return `Incorrect!` without an audit object.
- `environ()` returns both `FLAG` and `OPENAI_API_KEY`; the latter is empty in
  the repository template.

## Keys

Change both keys before the event:

- `ENCRYPT_KEY` — key used by `audit::encode_uuid` / `decode_uuid`.
- `HASH_KEY` — key used to derive the UUID payload.

Rotating either key invalidates all flags issued with the old key.

`OPENAI_API_KEY` must stay empty in the repository. `scripts/make_checker.py`
reads it from `.env` and writes the deployable checker to
`deploy/checker/aichan-uuid.rx`, which is gitignored:

```bash
python scripts/make_checker.py
```

Upload the generated `deploy/checker/aichan-uuid.rx` to the platform checker
folder, not the repository copy.

## Deployment

1. Generate the checker with `scripts/make_checker.py`.
2. Upload the generated `.rx` file to the challenge's checker folder.
3. Enable the dynamic environment so the platform injects `FLAG` from
   `environ()` into each team's container.
4. Keep the checker and its keys private. Players can run `env` inside the
   container and see `FLAG` and `OPENAI_API_KEY`, so use a restricted model key
   or an internal proxy without a key.

## Local check

Use the same `ret2script` runner as the platform:

```bash
ret2script environ ./aichan-uuid.rx
# -> FLAG: flag{<uuid>}

ret2script check ./aichan-uuid.rx --flag 'flag{<the same uuid>}'
# -> Correct = true
```

Also verify that:

- another team's valid flag returns `Incorrect!` with an audit object;
- a malformed flag such as `flag{abc}` returns `Incorrect!` without crashing.
