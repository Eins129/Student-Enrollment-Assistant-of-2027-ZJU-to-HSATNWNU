FROM node:24-alpine
WORKDIR /app
COPY server.mjs engine.mjs ai-policy.mjs deepseek.mjs admissions.mjs ./
COPY data/*.json ./data/
COPY public/index.html public/app.js public/match.mjs public/style.css ./public/
COPY public/ask.html public/header.html public/campus.css public/campus.js ./public/
COPY public/art/zju.svg public/art/qizhen.png ./public/art/
COPY public/admissions.html public/admissions.js public/admissions.css ./public/
USER node
ENV HOST=0.0.0.0 PORT=3000 SITE_MODE=public
CMD ["node", "server.mjs"]
