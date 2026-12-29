# What the host runs. It builds this after every push to master. It needs to be told TABLE_KEY, the secret part of the family's link, and
# REDIS_URL, where rooms are kept. It keeps nothing on its own disk.
FROM oven/bun:1.4-alpine AS build
WORKDIR /app
COPY . .
RUN bun build.ts

FROM oven/bun:1.4-alpine
WORKDIR /app
COPY --from=build /app/dist .
CMD ["bun", "index.tsx"]
