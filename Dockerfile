FROM node:24-alpine
WORKDIR /app
COPY server.mjs engine.mjs ./
COPY data/*.json ./data/
COPY public/index.html public/app.js public/style.css ./public/
USER node
ENV HOST=0.0.0.0 PORT=3000 SITE_MODE=public
CMD ["node", "server.mjs"]
