#!/bin/bash
set -u

rm -f /dev/null
touch /dev/null
chmod 0666 /dev/null

echo "[-] /dev/null -> $(ls -l /dev/null 2>/dev/null)"
