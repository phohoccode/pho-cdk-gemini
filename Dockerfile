# Stage 1: Build React + Vite frontend
FROM node:22-alpine AS client-builder
WORKDIR /app/client

COPY client/package.json client/package-lock.json ./
RUN npm ci

COPY client/ ./
RUN npm run build

# Stage 2: Production Node.js server + static SPA
FROM node:22-alpine AS runner
WORKDIR /app/server

ENV NODE_ENV=production
ENV PORT=3001
ENV UPSTREAM_URL=https://renewgpt.online
ENV G3M_UPSTREAM_URL=https://subcription.online/api/v1/gemini-3m

COPY server/package.json server/package-lock.json ./
RUN npm ci --omit=dev

COPY server/src ./src
COPY --from=client-builder /app/client/dist /app/client/dist

RUN mkdir -p /app/server/data

EXPOSE 3001

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 3001) + '/healthz').then(r => { if (!r.ok) process.exit(1); }).catch(() => process.exit(1));"

CMD ["node", "src/index.js"]
