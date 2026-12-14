# Contexto de build: raíz del monorepo.  docker build -f apps/server/Dockerfile -t basta-server .
FROM node:22-slim AS build
RUN apt-get update -y && apt-get install -y openssl && rm -rf /var/lib/apt/lists/* && corepack enable
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY packages/shared packages/shared
COPY apps/server apps/server
RUN pnpm install --frozen-lockfile --filter @basta/server...
RUN pnpm --filter @basta/server build

FROM node:22-slim
RUN apt-get update -y && apt-get install -y openssl && rm -rf /var/lib/apt/lists/* && corepack enable
ENV NODE_ENV=production PORT=3001 DATABASE_URL=file:/data/basta.db
WORKDIR /app
COPY --from=build /app /app
VOLUME /data
EXPOSE 3001
HEALTHCHECK --interval=30s --timeout=3s CMD node -e "fetch('http://localhost:'+process.env.PORT+'/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
WORKDIR /app/apps/server
CMD ["sh", "-c", "node scripts/prepare-db.mjs && node dist/index.js"]
