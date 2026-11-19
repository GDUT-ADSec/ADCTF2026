FROM ubuntu:22.04

RUN apt-get update && \
    apt-get install -y --no-install-recommends socat patchelf && \
    rm -rf /var/lib/apt/lists/*

RUN useradd -m -s /bin/bash ctf
WORKDIR /home/ctf

COPY draft libc.so.6 ld-linux-x86-64.so.2 /home/ctf/
COPY run.sh /home/ctf/run.sh
COPY entrypoint.sh /entrypoint.sh

# 固定 libc，避免不同机器的版本差异
RUN patchelf --set-interpreter /home/ctf/ld-linux-x86-64.so.2 \
             --set-rpath /home/ctf /home/ctf/draft && \
    chmod +x /home/ctf/draft /home/ctf/run.sh /entrypoint.sh

EXPOSE 10005
ENTRYPOINT ["/entrypoint.sh"]
