FROM ubuntu:22.04

RUN apt-get update && \
    apt-get install -y --no-install-recommends socat && \
    rm -rf /var/lib/apt/lists/*

RUN useradd -m -s /bin/bash ctf
WORKDIR /home/ctf

COPY badge /home/ctf/badge
COPY entrypoint.sh /entrypoint.sh
RUN chmod +x /home/ctf/badge /entrypoint.sh

EXPOSE 10001
ENTRYPOINT ["/entrypoint.sh"]
