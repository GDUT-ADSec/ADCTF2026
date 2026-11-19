FROM ubuntu:22.04

RUN apt-get update && \
    apt-get install -y --no-install-recommends socat && \
    rm -rf /var/lib/apt/lists/*

RUN useradd -m -s /bin/bash ctf
WORKDIR /home/ctf

COPY plugin /home/ctf/plugin
COPY entrypoint.sh /entrypoint.sh
RUN chmod +x /home/ctf/plugin /entrypoint.sh

EXPOSE 10002
ENTRYPOINT ["/entrypoint.sh"]
