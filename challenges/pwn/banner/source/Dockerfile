FROM ubuntu:22.04

RUN apt-get update && \
    apt-get install -y --no-install-recommends socat && \
    rm -rf /var/lib/apt/lists/*

RUN useradd -m -s /bin/bash ctf
WORKDIR /home/ctf

COPY banner /home/ctf/banner
COPY entrypoint.sh /entrypoint.sh
RUN chmod +x /home/ctf/banner /entrypoint.sh

EXPOSE 10004
ENTRYPOINT ["/entrypoint.sh"]
