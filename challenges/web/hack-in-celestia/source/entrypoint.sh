#!/bin/sh
set -e

DEFAULT='flag{INVALID_FLAG_CONTACT_ADMIN}'
printf '%s\n' "${FLAG:-$DEFAULT}" > /f14g
chmod 444 /f14g
unset FLAG

exec uv run --no-sync python -m hack_in_celestia
