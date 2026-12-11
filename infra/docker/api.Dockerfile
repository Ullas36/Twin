# syntax=docker/dockerfile:1.7
FROM node:25-alpine AS base
RUN corepack enable
WORKDIR /repo

FROM base AS build
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json .npmrc tsconfig.base.json ./
COPY packages/core/package.json packages/core/
COPY services/api/package.json services/api/
RUN pnpm install --frozen-lockfile --filter @twin/api... --ignore-scripts
COPY packages/core packages/core
COPY services/api services/api
RUN pnpm --filter @twin/core build && pnpm --filter @twin/api build \
 && pnpm --filter @twin/api deploy --prod --legacy /out

FROM node:25-alpine AS run
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build /out ./
USER node
EXPOSE 8080
HEALTHCHECK --interval=15s --timeout=3s CMD wget -qO- http://127.0.0.1:8080/healthz || exit 1
CMD ["node", "dist/server.js"]
