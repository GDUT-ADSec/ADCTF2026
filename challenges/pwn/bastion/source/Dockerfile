FROM ubuntu:22.04

RUN apt-get update && \
    apt-get install -y --no-install-recommends socat && \
    rm -rf /var/lib/apt/lists/*

RUN useradd -m -s /bin/bash ctf
WORKDIR /home/ctf

# 构建产物由 attachments/bastion 提供（Git LFS）
COPY attachments/bastion /home/ctf/bastion
COPY source/entrypoint.sh /entrypoint.sh
RUN chmod +x /home/ctf/bastion /entrypoint.sh

EXPOSE 10003
ENTRYPOINT ["/entrypoint.sh"]
