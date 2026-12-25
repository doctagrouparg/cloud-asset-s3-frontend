# This is the version of Node.js of package.json.
FROM node:26.15.1-alpine@sha256:5f34ae846dc28d3666d2929d94301a3cf79ca946c36f467525ee869dfb171e33 AS base
WORKDIR /app

# What is only needed to compile stays here.
FROM base AS build
# Without this, Next.js tells its servers how it is used.
ENV NEXT_TELEMETRY_DISABLED=1
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN npm install --global "$(node -p "require('./package.json').packageManager")"
# Node.js is already here: without this, pnpm downloads it again.
ENV pnpm_config_runtime=false
RUN pnpm install --frozen-lockfile
COPY . .
RUN pnpm run build

FROM base
# Docker puts here the name of the container, and Next.js would only listen on that address.
ENV HOSTNAME=0.0.0.0
COPY --from=build /app/.next/standalone ./
# Next.js leaves this one out. If there is a public/ folder some day, it has to be copied too.
COPY --from=build /app/.next/static ./.next/static
USER node
CMD ["node", "server.js"]
