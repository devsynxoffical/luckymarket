# One image definition for both Node services. Build with: docker compose build
FROM node:22-bookworm-slim AS base
ENV PNPM_HOME=/pnpm PATH=/pnpm:$PATH NEXT_TELEMETRY_DISABLED=1
RUN corepack enable
WORKDIR /app

FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/bot/package.json apps/bot/
COPY apps/dashboard/package.json apps/dashboard/
COPY packages/core/package.json packages/core/
COPY packages/db/package.json packages/db/
COPY packages/odoo/package.json packages/odoo/
RUN pnpm install --frozen-lockfile

FROM deps AS source
COPY . .

# Bot: channels, AI pipeline, jobs, websocket server, REST API, web chat page. Runs the TypeScript sources with tsx.
FROM source AS bot
ENV NODE_ENV=production
EXPOSE 4000
CMD ["pnpm", "start:bot"]

# Dashboard: Next.js, built at image build time.
FROM source AS dashboard
ENV NODE_ENV=production
RUN AUTH_SECRET=build-time-placeholder-not-used-at-runtime pnpm build:dashboard
EXPOSE 3000
CMD ["pnpm", "start:dashboard"]
