FROM node:22-alpine AS builder
WORKDIR /app

# Copy root workspace manifest first for better layer caching
COPY package.json ./
COPY libs/shared/package.json ./libs/shared/package.json
COPY service-a/package.json ./service-a/package.json
COPY service-b/package.json ./service-b/package.json

# Installing from the workspace root creates node_modules/@lumana/shared
# as a symlink into libs/shared automatically -- no manual copying needed.
RUN npm install --workspaces --include-workspace-root

COPY libs/shared ./libs/shared
COPY service-a ./service-a

RUN npm run build --workspace=@lumana/shared
RUN npm run build --workspace=service-a

FROM node:22-alpine
WORKDIR /app

COPY --from=builder /app/service-a/dist ./dist
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/service-a/package.json ./package.json
COPY --from=builder /app/libs/shared/dist ./node_modules/@lumana/shared/dist
COPY --from=builder /app/libs/shared/package.json ./node_modules/@lumana/shared/package.json

RUN mkdir -p /app/data

EXPOSE 3001
CMD ["node", "dist/main.js"]