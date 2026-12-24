# Frontend Angular, em duas etapas:
#   1. "build": instala as dependências e gera os arquivos estáticos (dist/)
#   2. final: o nginx serve esses arquivos na porta 80
FROM node:24-alpine AS build
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npx ng build

FROM nginx:1.29-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist/hello-world/browser /usr/share/nginx/html
EXPOSE 80
