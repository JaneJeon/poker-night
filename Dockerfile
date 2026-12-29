# What the host runs. It builds this after every push to master. The one thing it needs to be told is TABLE_KEY, the secret part of
# the link, and the one thing to keep is /data: the scores and the hand that's being played.
FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json .npmrc ./
RUN npm ci --ignore-scripts
COPY . .
RUN npm run build

FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production DATA_DIR=/data
COPY package.json package-lock.json .npmrc ./
RUN npm ci --omit=dev --ignore-scripts && npm cache clean --force
COPY src ./src
COPY --from=build /app/dist ./dist
# Not as another user: the host's disk belongs to root, and the scores are written there.
CMD ["node", "src/server.ts"]
