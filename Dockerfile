FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build -- --webpack && npm prune --omit=dev

FROM node:24-bookworm-slim AS runtime
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends gosu && rm -rf /var/lib/apt/lists/*
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=10000
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/.next ./.next
COPY --from=build --chown=node:node /app/public ./public
COPY --from=build --chown=node:node /app/package.json ./package.json
COPY docker-entrypoint.sh /usr/local/bin/easysign-entrypoint
RUN chmod 755 /usr/local/bin/easysign-entrypoint && mkdir -p /app/.data && chown node:node /app/.data
EXPOSE 10000
ENTRYPOINT ["/usr/local/bin/easysign-entrypoint"]
CMD ["sh", "-c", "exec ./node_modules/.bin/next start --hostname 0.0.0.0 --port ${PORT:-10000}"]
