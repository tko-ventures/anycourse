FROM debian:bookworm-slim

RUN apt-get update && apt-get install -y --no-install-recommends \
    bash \
    dash \
    coreutils \
    diffutils \
    gawk \
    sed \
    grep \
    gcc \
    libc6-dev \
    make \
    ncurses-bin \
    strace \
    python3 \
    socat \
    procps \
    file \
    gzip \
    perl \
    time \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /lab
CMD ["sleep", "infinity"]
