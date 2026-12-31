# Built from the root of the repo: docker build -f apps/file-opener/Dockerfile .
FROM oven/bun:1.4.4-alpine
# enosys: takes the network away from the process that opens a file (src/locked.ts).
RUN apk add --no-cache util-linux-misc setpriv
WORKDIR /repo
# Every workspace's package.json, or the lockfile does not fit.
COPY package.json bun.lock ./
COPY apps/web/package.json apps/web/
COPY apps/backend/package.json apps/backend/
COPY apps/ai-agent/package.json apps/ai-agent/
COPY apps/file-opener/package.json apps/file-opener/
COPY packages/shared/package.json packages/shared/
RUN bun install --frozen-lockfile --production --ignore-scripts --filter file-opener && rm -rf /root/.bun
COPY apps/file-opener apps/file-opener
WORKDIR /repo/apps/file-opener
# Starts as root on purpose: only root can give each file a user of its own (src/locked.ts).
CMD ["bun", "src/server.ts"]
