FROM node:24-bookworm-slim
WORKDIR /app
COPY package*.json tsconfig.json ./
RUN npm ci
COPY frontend frontend
COPY backend backend
RUN npm run build
USER node
CMD ["node","dist/server.js"]
