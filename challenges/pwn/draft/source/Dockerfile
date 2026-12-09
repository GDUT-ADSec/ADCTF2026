FROM ubuntu:22.04

RUN apt-get update && \
    apt-get install -y --no-install-recommends socat && \
    rm -rf /var/lib/apt/lists/*

RUN useradd -m -s /bin/bash ctf
WORKDIR /home/ctf

# 构建产物与固定 libc 由 attachments/ 提供（Git LFS）
COPY attachments/draft /home/ctf/draft
COPY attachments/libc.so.6 attachments/ld-linux-x86-64.so.2 /home/ctf/
COPY source/run.sh /home/ctf/run.sh
COPY source/entrypoint.sh /entrypoint.sh

RUN chmod +x /home/ctf/draft /home/ctf/run.sh /entrypoint.sh

EXPOSE 10005
ENTRYPOINT ["/entrypoint.sh"]
