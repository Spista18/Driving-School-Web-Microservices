FROM node:20-alpine
RUN apk add --no-cache openssl libc6-compat

WORKDIR /app

RUN corepack enable

COPY package.json pnpm-workspace.yaml tsconfig.base.json ./
COPY packages/common/package.json packages/common/package.json
COPY services/api-gateway/package.json services/api-gateway/package.json
COPY services/auth-service/package.json services/auth-service/package.json
COPY services/identity-service/package.json services/identity-service/package.json
COPY services/lesson-service/package.json services/lesson-service/package.json
COPY services/calendar-service/package.json services/calendar-service/package.json

RUN pnpm install --frozen-lockfile=false

COPY packages/common packages/common
COPY services/identity-service services/identity-service

RUN pnpm --filter @drivingschool/common prisma:generate && pnpm --filter @drivingschool/common build && pnpm --filter @drivingschool/identity-service build:service

EXPOSE 3001

CMD ["pnpm", "--filter", "@drivingschool/identity-service", "start:prod"]
