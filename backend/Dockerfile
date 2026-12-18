FROM node:24-bookworm AS build-deps

RUN apt-get update -o APT::Update::Error-Mode=any \
    && DEBIAN_FRONTEND=noninteractive apt-get upgrade -y \
    && rm -rf /var/lib/apt/lists/*

ADD https://github.com/Yelp/dumb-init/releases/download/v1.2.1/dumb-init_1.2.1_amd64 /usr/local/bin/dumb-init
RUN chmod +x /usr/local/bin/dumb-init

WORKDIR /usr/src/app
COPY package*.json ./
COPY patches/ ./patches/
RUN npm ci

COPY tsconfig.json ./
COPY src/ ./src/
RUN npm run build && npm prune --omit=dev

FROM node:24-bookworm-slim

WORKDIR /usr/src/app
RUN apt-get update -o APT::Update::Error-Mode=any \
    && DEBIAN_FRONTEND=noninteractive apt-get upgrade -y \
    && apt-get install -y --no-install-recommends ca-certificates \
    && rm -rf /var/lib/apt/lists/* \
    && rm -rf /usr/local/lib/node_modules/npm /usr/local/bin/npm /usr/local/bin/npx \
    && install -d -m 0700 -o node -g node public baileys-auth

COPY --from=build-deps /usr/local/bin/dumb-init /usr/local/bin/
COPY --from=build-deps /usr/src/app/node_modules ./node_modules
COPY --from=build-deps /usr/src/app/dist ./dist
COPY package.json .sequelizerc ./

ENV NODE_ENV=production
ENV PORT=3000

EXPOSE 3000

USER node
ENTRYPOINT ["dumb-init", "--"]
CMD ["sh", "-c", "umask 077; exec flock -n -F \"${BAILEYS_AUTH_ROOT:-/usr/src/app/baileys-auth}/.owner.lock\" node dist/server.js"]