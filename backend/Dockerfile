# Build stage
FROM node:22-alpine AS builder

WORKDIR /app
# O projeto usa pnpm (não há package-lock.json, então `npm ci` falhava)
RUN corepack enable

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile

COPY . .
RUN pnpm run build

# Production stage
FROM node:22-alpine

WORKDIR /app
ENV NODE_ENV=production
RUN corepack enable

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile --prod

COPY --from=builder /app/dist ./dist

# Cloud Run usa PORT=8080; localmente usamos 3001 via docker-compose
EXPOSE 8080
USER node

CMD ["node", "dist/index.js"]
