FROM node:20-bookworm-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM node:20-bookworm-slim AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

FROM node:20-bookworm-slim AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000

# Note: this image packages the Next.js app runtime.
# Document parsing still requires a compatible Python parser runtime to be provided separately.

COPY --from=builder /app/public ./public
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/src/database/postgres-schema.sql ./src/database/postgres-schema.sql
COPY --from=builder /app/scripts/run_docling_parser.py ./scripts/run_docling_parser.py

EXPOSE 3000

CMD ["node", "server.js"]
