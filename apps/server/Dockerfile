# Built from the root of the repository with "npm run build:image".
FROM node:26-slim@sha256:a74d637856659a6f5bb7e8e815a0c9c0be1901711ae0d0279c1e8a53e8d0c27e
LABEL org.opencontainers.image.source=https://github.com/HeikoKlare/orghanize

WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/server/package.json apps/server/
RUN npm ci --workspace @orghanize/server --omit=dev --ignore-scripts && npm cache clean --force

COPY apps/server/src apps/server/src

RUN mkdir /data && chown node:node /data
VOLUME /data
USER node
WORKDIR /app/apps/server

ARG VERSION=unknown
ENV VERSION=$VERSION DATA_DIR=/data PORT=8080
EXPOSE 8080
HEALTHCHECK --start-period=20s \
  CMD ["node", "-e", "fetch('http://127.0.0.1:8080').then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
CMD ["node", "src/main.ts"]
