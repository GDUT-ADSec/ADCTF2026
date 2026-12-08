
# Build stage
FROM debian:bookworm-slim@sha256:734a72b3d6142a71993b4bc580ca01d8ca687f77a2c422d96a961d3376b179bc AS builder

RUN apt-get update \
    && apt-get install -y --no-install-recommends \
        g++=4:12.2.0-3 \
        gcc-12=12.2.0-14+deb12u1 \
        libstdc++-12-dev=12.2.0-14+deb12u1 \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /src

COPY checker.cc .

RUN g++ -std=c++20 -O2 -pipe \
    -o main checker.cc

# Runtime stage
FROM debian:bookworm-slim@sha256:734a72b3d6142a71993b4bc580ca01d8ca687f77a2c422d96a961d3376b179bc

RUN apt-get update \
    && apt-get install -y --no-install-recommends \
        socat=1.7.4.4-2 \
        libstdc++6=12.2.0-14+deb12u1 \
        libc6=2.36-9+deb12u14 \
    && rm -rf /var/lib/apt/lists/* \
    && useradd -r -u 10001 -m ctf

WORKDIR /app

COPY --from=builder /src/main /app/main
COPY 01.in /app/01.in

USER ctf

EXPOSE 1337

CMD ["socat", "-d", "-d", "-T", "300", \
     "TCP-LISTEN:1337,reuseaddr,fork,max-children=32,nodelay", \
     "EXEC:/app/main /app/01.in"]
