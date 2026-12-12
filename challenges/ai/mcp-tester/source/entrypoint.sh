#!/bin/bash

TEMP=$(python3 -m uuid)
mkdir -p /tmp/$TEMP
echo $FLAG > /tmp/$TEMP/f1@g-7355608
chmod 600 /tmp/$TEMP/f1@g-7355608
unset FLAG

cd /app
python3 src/challenge_mcp_tester
