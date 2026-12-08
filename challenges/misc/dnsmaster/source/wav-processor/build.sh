#!/bin/bash

ffmpeg -ss 14.70 -t 6 -i audio.mp3 -vn -ac 1 -ar 48000 -c:a pcm_s16le carrier.wav
uv run main.py "13378" --carve --carrier carrier.wav -o ../content/wave.wav \
    --fmin 500 --fmax 8000 --col-ms 80 --nfft 512 --depth 0
