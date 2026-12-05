FROM oven/bun:1 AS build

WORKDIR /app

COPY package.json bun.lock ./
COPY patches ./patches
RUN bun install --frozen-lockfile

COPY . .

ENV VITE_API_URL=__RUNTIME_VITE_API_URL__
ENV VITE_SITE_URL=__RUNTIME_VITE_SITE_URL__
ENV VITE_DATAXAMAS_API_KEY=__RUNTIME_VITE_DATAXAMAS_API_KEY__

RUN bun run build

FROM oven/bun:1-slim

WORKDIR /app
ENV NODE_ENV=production

COPY --from=build /app/package.json /app/bun.lock ./
COPY --from=build /app/patches ./patches
RUN bun install --frozen-lockfile --production

COPY --from=build /app/dist ./dist

COPY docker-entrypoint.sh ./
RUN sed -i 's/\r$//' docker-entrypoint.sh && chmod +x docker-entrypoint.sh

EXPOSE 3000

ENTRYPOINT ["./docker-entrypoint.sh"]
CMD ["bun", "run", "start"]
