# syntax=docker/dockerfile:1.7
#
# monki-roots production image: one image, one process. The API serves the
# web app from build/public. Build context is the repo root.
#
#   docker build --target runtime -t monki-roots:local .
#
# Deployment tools pass --target, so the final stage must stay named
# `runtime`. The Node version matches .nvmrc (docker/dockerfile.test.mjs).

########################################################################
# gitsha: record the commit being built. Needs .git in the build context,
# so .dockerignore must not exclude it. A GIT_SHA build arg wins.
########################################################################
FROM alpine/git:v2.54.1 AS gitsha
ARG GIT_SHA=""
WORKDIR /src
COPY .git ./.git
RUN if [ -n "$GIT_SHA" ]; then echo "$GIT_SHA"; \
    else git rev-parse --verify -q HEAD || echo dev; fi > /git-sha

########################################################################
# deps: full install (dev dependencies included).
# scripts/test-offline.sh runs the suite on this stage too.
########################################################################
FROM node:24.20.0-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
COPY scripts/install-git-hooks.mjs scripts/
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY packages/shared/package.json packages/shared/
COPY e2e/package.json e2e/
RUN npm ci --no-audit --no-fund

########################################################################
# build: shared -> web -> api, then the version file, the web app in the API's
# public folder and its Brotli and gzip copies next to it.
########################################################################
FROM deps AS build
COPY apps ./apps
COPY packages ./packages
# apps/api/bin/test.ts imports the test network guard and `node ace build`
# type-checks it. It never reaches the runtime stage.
COPY scripts/test/no-network.mjs ./scripts/test/
RUN npm run build -w @monkiroots/shared \
 && npm run build -w @monkiroots/web \
 && npm run build -w @monkiroots/api
RUN node -p "require('./package.json').version" > apps/api/build/.app-version \
 && mkdir -p apps/api/build/public \
 && cp -R apps/web/dist/web/browser/. apps/api/build/public/ \
 && (cd apps/api/build && node ace static:compress)

########################################################################
# prod-deps: runtime dependencies only, in the workspace layout, so
# node_modules/@monkiroots/shared keeps resolving to packages/shared.
# --omit=optional drops tools that are optional peers of runtime packages.
########################################################################
FROM node:24.20.0-slim AS prod-deps
WORKDIR /app
COPY package.json package-lock.json ./
COPY scripts/install-git-hooks.mjs scripts/
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY packages/shared/package.json packages/shared/
COPY e2e/package.json e2e/
RUN npm ci --omit=dev --omit=optional -w @monkiroots/api -w @monkiroots/shared --no-audit --no-fund
# npm nests here what the root has in another version (the MCP SDK, which the Angular
# CLI pins too). Without anything nested the folder has to exist for the copy below.
RUN mkdir -p apps/api/node_modules

########################################################################
# runtime
########################################################################
FROM node:24.20.0-slim AS runtime
ENV NODE_ENV=production \
    TZ=UTC \
    HOST=0.0.0.0 \
    PORT=3333 \
    LOG_LEVEL=info \
    DB_PATH=/data/monki-roots.sqlite \
    MIGRATE_ON_START=true
WORKDIR /app
COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=prod-deps /app/apps/api/node_modules ./apps/api/node_modules
COPY --from=build /app/packages/shared/package.json ./packages/shared/package.json
COPY --from=build /app/packages/shared/dist ./packages/shared/dist
COPY --from=build /app/apps/api/build ./apps/api/build
COPY --from=gitsha /git-sha ./apps/api/build/.git-sha
COPY docker/entrypoint.mjs ./apps/api/build/entrypoint.mjs
# A new named volume copies the ownership of this folder. The code above
# stays owned by root: the app can read it, not change it.
RUN mkdir /data && chown node:node /data
WORKDIR /app/apps/api/build
USER node
EXPOSE 3333
# No curl in the image: probe with Node's fetch.
HEALTHCHECK --interval=10s --timeout=6s --start-period=60s --retries=5 \
  CMD ["node", "-e", "fetch(`http://127.0.0.1:${process.env.PORT}/api/health`).then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]
CMD ["node", "entrypoint.mjs"]
