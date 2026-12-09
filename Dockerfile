FROM node:22-alpine
WORKDIR /app
COPY package.json server.js domain.js routes.js docs.js ./
RUN npm install --omit=dev --ignore-scripts --no-audit --no-fund
COPY frontend ./frontend
ENV HOST=0.0.0.0 PORT=8080
EXPOSE 8080
USER node
CMD ["node","server.js"]
