#!/bin/sh
if [ -n "$FLAG" ]; then
  echo "$FLAG" > /flag.txt
  chmod 444 /flag.txt
fi
exec "$@"
