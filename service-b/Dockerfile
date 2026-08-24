FROM node:22-alpine AS builder
WORKDIR /app

COPY package.json ./
COPY libs/shared/package.json ./libs/shared/package.json
COPY service-a/package.json ./service-a/package.json
COPY service-b/package.json ./service-b/package.json

RUN npm install --workspaces --include-workspace-root

COPY libs/shared ./libs/shared
COPY service-b ./service-b

RUN npm run build --workspace=@lumana/shared
RUN npm run build --workspace=service-b

FROM node:22-alpine
WORKDIR /app

COPY --from=builder /app/service-b/dist ./dist
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/service-b/package.json ./package.json
COPY --from=builder /app/libs/shared/dist ./node_modules/@lumana/shared/dist
COPY --from=builder /app/libs/shared/package.json ./node_modules/@lumana/shared/package.json

RUN mkdir -p /app/reports

EXPOSE 3002
CMD ["node", "dist/main.js"]