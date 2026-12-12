FROM node:24-bookworm-slim@sha256:dc26ae92c9fb15cf6b1d63e20f0944b2efe0f115b20e00be48fb23fceb061c54 AS base
WORKDIR /app
COPY package.json package-lock.json ./

FROM base AS browser
RUN npm ci --include=dev --no-audit --no-fund
COPY public/*.js public/
RUN npm run build:client && node --check public/play.js

FROM base
ENV NODE_ENV=production HOST=0.0.0.0 PORT=4173
RUN npm ci --omit=dev --no-audit --no-fund && npm cache clean --force
COPY *.js ./
COPY public/ public/
COPY --from=browser /app/public/play.js public/
COPY test/ test/
USER node
EXPOSE 4173
CMD ["node", "server.js"]
