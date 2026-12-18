# Stage 1: Build server (TypeScript) and web frontend (Vite)
FROM node:22-bookworm-slim AS builder

WORKDIR /app

COPY server/package.json server/package-lock.json ./server/
COPY web/package.json web/package-lock.json ./web/

RUN npm --prefix server ci && npm --prefix web ci

COPY server ./server
COPY web ./web

RUN npm --prefix server run build && npm --prefix web run build

# Stage 2: Runtime with Node.js + official Calibre Linux installation
FROM node:22-bookworm-slim AS runtime

ENV DEBIAN_FRONTEND=noninteractive

RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates \
    wget \
    xz-utils \
    xdg-utils \
    python3 \
    sqlite3 \
    libegl1 \
    libgl1 \
    libopengl0 \
    libxcb-cursor0 \
    libx11-xcb1 \
    libxkbcommon0 \
    libxkbfile1 \
    libfontconfig1 \
    libnss3 \
    libxdamage1 \
    libxcomposite1 \
    libxrandr2 \
    libasound2 \
    libxtst6 \
    fonts-dejavu-core \
    fonts-liberation \
    && wget -nv -O- https://download.calibre-ebook.com/linux-installer.sh | sh /dev/stdin \
    && rm -rf /var/lib/apt/lists/* /tmp/*

WORKDIR /app

COPY server/package.json server/package-lock.json ./server/
RUN npm --prefix server ci --omit=dev

COPY --from=builder /app/server/dist ./server/dist
COPY --from=builder /app/web/dist ./web/dist
COPY docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh

RUN sed -i 's/\r$//' /usr/local/bin/docker-entrypoint.sh \
    && chmod +x /usr/local/bin/docker-entrypoint.sh \
    && mkdir -p /libraries /config /tmp/calibre-cache

ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=4173 \
    CALIBRE_PORT=8081 \
    CALIBRE_BIN_DIR=/opt/calibre \
    CALIBRE_CONFIG_DIRECTORY=/config \
    CALIBRE_CACHE_DIRECTORY=/tmp/calibre-cache \
    QT_QPA_PLATFORM=offscreen

EXPOSE 4173

ENTRYPOINT ["/usr/local/bin/docker-entrypoint.sh"]
