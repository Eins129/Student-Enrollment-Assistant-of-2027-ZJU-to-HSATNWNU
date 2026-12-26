FROM node:24-alpine
WORKDIR /app
COPY server.mjs web-assets.mjs http-policy.mjs engine.mjs ai-policy.mjs ai-review.mjs deepseek.mjs admissions.mjs ./
COPY data/*.json ./data/
COPY public/photos/*.webp ./public/photos/
COPY public/index.html public/app.js public/match.mjs public/question-guard.mjs public/robots.txt public/style.css ./public/
COPY public/ask.html public/header.html public/campus.css public/campus.js public/dialog.js ./public/
COPY public/art/zju.svg public/art/qizhen.png ./public/art/
COPY public/admissions.html public/admissions.js public/admissions.css ./public/
COPY public/lakeside.css public/lakeside.js public/lake-frame.js public/lake-worker.js public/theme.js public/interior.css public/scenery.js public/paintings.js ./public/
COPY public/sky.js public/architecture.js public/shoreline.js public/lamps.js public/water.js public/lotus.js ./public/
COPY public/art/ink-lake.svg public/art/ink-lotus.svg public/art/ink-ginkgo.svg ./public/art/
COPY public/art/shore.webp public/art/lotus.webp public/art/library.webp ./public/art/
COPY public/fonts/sans-sc.woff2 public/fonts/serif-sc.woff2 public/fonts/OFL-sans.txt public/fonts/OFL-serif.txt ./public/fonts/
COPY public/record-routes.mjs public/record-views.css public/record-charts.js public/record-charts.css ./public/
COPY public/art/lagoon.webp public/art/grove.webp public/art/portal.webp public/art/lamplit.webp public/art/ink-arches.svg public/art/ink-study.svg ./public/art/
USER node
ENV HOST=0.0.0.0 PORT=3000
CMD ["node", "server.mjs"]
