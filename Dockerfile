FROM node:20-alpine AS base

# Установка зависимостей
FROM base AS deps
WORKDIR /app
COPY package.json package-lock.json* ./
LABEL ru.scentory.stage=ci
RUN npm ci --no-audit --no-fund && npm cache clean --force

# Сборка проекта
FROM base AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
LABEL ru.scentory.stage=build
RUN SCENT_DOCKER_BUILD=1 NEXT_TELEMETRY_DISABLED=1 npm run build && rm -rf .next/cache

# Запуск в production
FROM base AS runner
WORKDIR /app
LABEL ru.scentory.stage=app
ENV NODE_ENV=production

RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 nextjs

COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

COPY --from=builder /app/scripts/database-url.mjs ./scripts/database-url.mjs
COPY --from=builder /app/node_modules/postgres ./node_modules/postgres
COPY --from=builder /app/scripts/cdek.mjs ./scripts/cdek.mjs
RUN chmod 0555 ./scripts && chmod 0444 ./scripts/database-url.mjs && chmod -R a=rX ./public

USER nextjs
EXPOSE 3000
ENV PORT=3000
CMD ["node", "server.js"]
