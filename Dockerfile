# What the host runs. It builds this after every push to master. The one thing it needs to be told is TABLE_KEY, the secret part of
# the link, and the one thing to keep is /data: the scores and the hand that's being played.
FROM oven/bun:1.4-alpine AS build
WORKDIR /app
COPY . .
RUN bun build.ts

FROM oven/bun:1.4-alpine
WORKDIR /app
COPY --from=build /app/dist .
ENV DATA_DIR=/data
CMD ["bun", "index.tsx"]
