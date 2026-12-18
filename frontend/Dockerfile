FROM node:24-alpine as build-deps
WORKDIR /usr/src/app
COPY package*.json ./
COPY patches/ ./patches/
RUN npm ci
COPY index.html vite.config.mjs ./
COPY src/ ./src/
COPY public/ ./public/
RUN npm run build

FROM nginx:alpine
RUN apk add --no-cache jq

ENV PUBLIC_HTML=/var/www/public/

COPY .docker/nginx/include.d /etc/nginx/include.d/
COPY .docker/nginx/sites.d /etc/nginx/sites.d/
COPY .docker/nginx/conf.d/default.conf /etc/nginx/lawet.conf.template
COPY --from=build-deps /usr/src/app/build ${PUBLIC_HTML}
EXPOSE 443

COPY .docker/add-env-vars.sh /docker-entrypoint.d/01-add-env-vars.sh
RUN chmod +x /docker-entrypoint.d/01-add-env-vars.sh