FROM ubuntu:22.04 AS build

RUN apt-get update && \
    apt-get install -y --no-install-recommends gcc libc6-dev && \
    rm -rf /var/lib/apt/lists/*

WORKDIR /src
COPY source/ghost.c /src/ghost.c

RUN gcc -o /src/ghost /src/ghost.c \
    -fPIE -pie -Wl,-z,relro,-z,now \
    -fno-stack-protector -O0 -s -fcf-protection=none

FROM ubuntu:22.04

RUN apt-get update && \
    apt-get install -y --no-install-recommends socat patchelf && \
    rm -rf /var/lib/apt/lists/*

RUN useradd -m -s /bin/bash ctf
WORKDIR /home/ctf

COPY --from=build /src/ghost /home/ctf/ghost
COPY attachments/libc.so.6 attachments/ld-linux-x86-64.so.2 /home/ctf/
COPY source/entrypoint.sh /entrypoint.sh

RUN patchelf --set-interpreter /home/ctf/ld-linux-x86-64.so.2 \
             --set-rpath /home/ctf /home/ctf/ghost && \
    chmod +x /home/ctf/ghost /entrypoint.sh

EXPOSE 10006
ENTRYPOINT ["/entrypoint.sh"]
