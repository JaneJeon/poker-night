# What the host runs. It builds this after every push to master. It needs to be told TABLE_KEY, the secret part of the family's link, and
# REDIS_URL, where rooms are kept. It keeps nothing on its own disk.
FROM node:26-alpine AS build
WORKDIR /app
COPY package.json package-lock.json .npmrc ./
RUN npm ci --ignore-scripts
COPY . .
RUN npm run build

FROM node:26-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json .npmrc ./
RUN npm ci --omit=dev --ignore-scripts && npm cache clean --force
COPY src ./src
COPY --from=build /app/dist ./dist
USER node
CMD ["node", "src/server.ts"]
