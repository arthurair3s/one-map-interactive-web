FROM node:26-alpine@sha256:5f34ae846dc28d3666d2929d94301a3cf79ca946c36f467525ee869dfb171e33 AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM node:26-alpine@sha256:5f34ae846dc28d3666d2929d94301a3cf79ca946c36f467525ee869dfb171e33 AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .

# NEXT_PUBLIC_* vars are inlined into the client bundle at `next build` time, not read at
# container start — a runtime `environment:` entry in docker-compose would silently do
# nothing to the already-compiled bundle, so this has to be a build ARG instead.
ARG NEXT_PUBLIC_API_URL
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL

# CloudsLayer tuning (src/components/map/CloudsLayer.tsx) — see .env.example.
ARG NEXT_PUBLIC_CLOUDS_OPACITY
ENV NEXT_PUBLIC_CLOUDS_OPACITY=$NEXT_PUBLIC_CLOUDS_OPACITY
ARG NEXT_PUBLIC_CLOUDS_SPEED
ENV NEXT_PUBLIC_CLOUDS_SPEED=$NEXT_PUBLIC_CLOUDS_SPEED

RUN npm run build

FROM node:26-alpine@sha256:5f34ae846dc28d3666d2929d94301a3cf79ca946c36f467525ee869dfb171e33 AS runner
WORKDIR /app
ENV NODE_ENV=production

# `output: "standalone"` (next.config.ts) doesn't copy these two on its own — the docs
# assume a CDN serves them, but there's no CDN here.
COPY --from=builder --chown=node:node /app/public ./public
COPY --from=builder --chown=node:node /app/.next/standalone ./
COPY --from=builder --chown=node:node /app/.next/static ./.next/static

# The image comes with an unprivileged `node` user; the server only needs to write under .next/.
USER node

EXPOSE 3000
ENV PORT=3000
# Docker sets $HOSTNAME to the container ID by default, and the standalone server.js
# reads it as the bind address — without this override it tries to getaddrinfo() the
# container ID itself and fails (EAI_AGAIN) instead of binding 0.0.0.0.
ENV HOSTNAME=0.0.0.0
CMD ["node", "server.js"]
