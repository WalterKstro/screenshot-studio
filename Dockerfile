FROM oven/bun:1.4.2-debian AS build
WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile --ignore-scripts
COPY . .
RUN bun run build && bun build scripts/fetch-frames.ts --target=bun --outfile .output/fetch-frames.js

FROM oven/bun:1.4.2-debian
WORKDIR /app
ENV NODE_ENV=production NUXT_DATA_DIR=/data PLAYWRIGHT_BROWSERS_PATH=/opt/browsers
# Chromium, en la misma versión que espera Playwright
COPY package.json /tmp/package.json
RUN apt-get update && apt-get install -y --no-install-recommends tini \
  && bunx "playwright@$(bun -p "require('/tmp/package.json').dependencies.playwright")" install --with-deps --only-shell chromium \
  && rm -rf /var/lib/apt/lists/* /tmp/* /root/.bun
COPY docker-entrypoint.sh /usr/local/bin/
COPY --from=build /app/.output ./
EXPOSE 3000
ENTRYPOINT ["tini", "--", "docker-entrypoint.sh"]
CMD ["bun", "server/index.mjs"]
