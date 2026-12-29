# Built from the root of the repository with "npm run build:image", after "npm run build".
FROM node:26-slim@sha256:a74d637856659a6f5bb7e8e815a0c9c0be1901711ae0d0279c1e8a53e8d0c27e
LABEL org.opencontainers.image.source=https://github.com/HeikoKlare/orghanize

WORKDIR /app
COPY package.json package-lock.json ./
COPY packages/core/package.json packages/core/
COPY packages/github/package.json packages/github/
COPY apps/server/package.json apps/server/
RUN npm ci --workspace @orghanize/server --omit=dev --ignore-scripts && npm cache clean --force

COPY packages/core/src packages/core/src
COPY packages/github/src packages/github/src
COPY apps/server/src apps/server/src
# The same files as on GitHub Pages, with the pull requests that were collected before the build.
COPY apps/web/dist apps/web/dist

RUN mkdir /data && chown node:node /data
VOLUME /data
USER node
WORKDIR /app/apps/server

ENV DATA_DIR=/data PORT=8080
EXPOSE 8080
HEALTHCHECK --start-period=20s \
  CMD ["node", "-e", "fetch('http://127.0.0.1:8080').then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
CMD ["node", "src/main.ts"]
