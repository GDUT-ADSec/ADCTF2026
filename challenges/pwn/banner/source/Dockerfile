FROM ubuntu:22.04 AS build

RUN apt-get update && \
    apt-get install -y --no-install-recommends gcc libc6-dev && \
    rm -rf /var/lib/apt/lists/*

WORKDIR /src
COPY banner.c /src/banner.c

RUN gcc -o /src/banner /src/banner.c \
    -no-pie -fno-stack-protector -O0 \
    -fcf-protection=none -Wno-format-security

FROM ubuntu:22.04

RUN apt-get update && \
    apt-get install -y --no-install-recommends socat && \
    rm -rf /var/lib/apt/lists/*

RUN useradd -m -s /bin/bash ctf
WORKDIR /home/ctf

COPY --from=build /src/banner /home/ctf/banner
COPY entrypoint.sh /entrypoint.sh
RUN chmod +x /home/ctf/banner /entrypoint.sh

EXPOSE 10004
ENTRYPOINT ["/entrypoint.sh"]
