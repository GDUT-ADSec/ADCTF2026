FROM ubuntu:22.04

RUN apt-get update && \
    apt-get install -y --no-install-recommends socat && \
    rm -rf /var/lib/apt/lists/*

RUN useradd -m -s /bin/bash ctf
WORKDIR /home/ctf

COPY bastion /home/ctf/bastion
COPY entrypoint.sh /entrypoint.sh
RUN chmod +x /home/ctf/bastion /entrypoint.sh

EXPOSE 10003
ENTRYPOINT ["/entrypoint.sh"]
