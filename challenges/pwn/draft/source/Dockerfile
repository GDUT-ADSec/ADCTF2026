FROM ubuntu:22.04 AS build

RUN apt-get update && \
    apt-get install -y --no-install-recommends gcc libc6-dev && \
    rm -rf /var/lib/apt/lists/*

WORKDIR /src
COPY source/draft.c /src/draft.c

RUN gcc -o /src/draft /src/draft.c \
    -no-pie -fno-stack-protector -O0 \
    -fcf-protection=none -Wno-stringop-overflow

FROM ubuntu:22.04

RUN apt-get update && \
    apt-get install -y --no-install-recommends socat patchelf && \
    rm -rf /var/lib/apt/lists/*

RUN useradd -m -s /bin/bash ctf
WORKDIR /home/ctf

COPY --from=build /src/draft /home/ctf/draft
COPY attachments/libc.so.6 attachments/ld-linux-x86-64.so.2 /home/ctf/
COPY source/run.sh /home/ctf/run.sh
COPY source/entrypoint.sh /entrypoint.sh

# 固定 libc，避免不同机器的 glibc 版本差异
RUN patchelf --set-interpreter /home/ctf/ld-linux-x86-64.so.2 \
             --set-rpath /home/ctf /home/ctf/draft && \
    chmod +x /home/ctf/draft /home/ctf/run.sh /entrypoint.sh

EXPOSE 10005
ENTRYPOINT ["/entrypoint.sh"]
