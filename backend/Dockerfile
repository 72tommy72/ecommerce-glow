# ---------- build ----------
FROM node:20-alpine AS build

WORKDIR /app

# Dependencies resolve before the source is copied, so a code change does not
# re-resolve the whole tree.
COPY package*.json ./
RUN npm ci

COPY tsconfig.json ./
COPY src ./src
COPY api ./api
COPY docs ./docs
COPY scripts ./scripts

RUN npm run build

# Drop the toolchain: a production image carrying devDependencies is larger and
# a wider attack surface for nothing.
RUN npm prune --omit=dev

# ---------- runtime ----------
FROM node:20-alpine AS runtime

# dumb-init as PID 1 so SIGTERM reaches Node and the drain in main.ts runs.
# Without it the container is killed mid-request on every deploy.
RUN apk add --no-cache dumb-init

ENV NODE_ENV=production
WORKDIR /app

COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY --from=build /app/package.json ./package.json

# Never run as root.
USER node

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=3s --start-period=20s --retries=3 \
    CMD node -e "fetch('http://localhost:3000/health/ready').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

ENTRYPOINT ["dumb-init", "--"]
CMD ["node", "dist/src/main.js"]
