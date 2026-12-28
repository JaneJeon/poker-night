# Only needed if this ever moves off Railway. It's the same single file, plus a folder to keep.
FROM oven/bun:1.4-alpine
WORKDIR /app
COPY dist/index.tsx .
ENV PORT=3000 DATA_DIR=/data
VOLUME /data
EXPOSE 3000
CMD ["bun", "index.tsx"]
