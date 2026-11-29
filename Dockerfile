FROM node:22-bookworm-slim AS build

WORKDIR /app

ARG EXPO_PUBLIC_API_URL=https://sotaq-api-production.up.railway.app
ENV EXPO_PUBLIC_API_URL=$EXPO_PUBLIC_API_URL
ENV CI=1
ENV EXPO_NO_TELEMETRY=1

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npx expo export --platform web

FROM caddy:2-alpine

COPY web/Caddyfile /etc/caddy/Caddyfile
COPY --from=build /app/dist /srv

ENV PORT=8080
EXPOSE 8080
