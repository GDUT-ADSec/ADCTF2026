FROM ubuntu:22.04

RUN apt-get update && \
    apt-get install -y --no-install-recommends socat patchelf && \
    rm -rf /var/lib/apt/lists/*

RUN useradd -m -s /bin/bash ctf
WORKDIR /home/ctf

COPY ghost libc.so.6 ld-linux-x86-64.so.2 /home/ctf/
COPY entrypoint.sh /entrypoint.sh

RUN patchelf --set-interpreter /home/ctf/ld-linux-x86-64.so.2 \
             --set-rpath /home/ctf /home/ctf/ghost && \
    chmod +x /home/ctf/ghost /entrypoint.sh

EXPOSE 10006
ENTRYPOINT ["/entrypoint.sh"]
