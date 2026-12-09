FROM node:22-alpine
WORKDIR /app
COPY package.json ./
COPY src ./src
COPY static ./static
RUN mkdir -p /data
ENV STASH_DATA_DIR=/data
EXPOSE 8030
CMD ["node", "src/cli.js", "serve", "--port", "8030"]
