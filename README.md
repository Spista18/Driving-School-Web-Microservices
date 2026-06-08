# DrivingSchool Web App

Production-oriented web application for a driving school platform. The project replaces an Android client with a web frontend backed by NestJS microservices, PostgreSQL, Prisma, Firebase Authentication, and Google Calendar OAuth integration.

## Architecture

- `frontend`: React + Vite + TypeScript + TailwindCSS + React Router + TanStack Query
- `backend/services/api-gateway`: public REST entry point on port `8080`
- `backend/services/auth-service`: Firebase token verification and internal JWT issuing on port `8081`
- `backend/services/identity-service`: users, roles, and schools on port `3001`
- `backend/services/lesson-service`: driving lesson CRUD on port `3002`
- `backend/services/calendar-service`: Google Calendar OAuth, free/busy, and lesson event creation on port `3003`
- `backend/packages/common`: Prisma schema/client helpers, JWT guard, and shared utilities

The frontend communicates only with the API Gateway. Backend services communicate over REST by Docker service name.

## Prerequisites

- Node.js 20+
- pnpm 9+
- Docker Desktop
- A Firebase project with web app credentials
- Google OAuth 2.0 client credentials for Calendar API

## Environment

Create backend and frontend env files from the examples:

```powershell
Copy-Item backend\.env.example backend\.env
Copy-Item frontend\.env.example frontend\.env
```

For Docker Compose, keep `DATABASE_URL` pointed at the internal Postgres service:

```env
DATABASE_URL=postgresql://drivingschool:drivingschool@postgres:5432/drivingschool?schema=public
JWT_SECRET=replace-with-a-long-random-secret
FIREBASE_PROJECT_ID=your-firebase-project-id
GOOGLE_OAUTH_CLIENT_ID=your-google-oauth-client-id
GOOGLE_OAUTH_CLIENT_SECRET=your-google-oauth-client-secret
GOOGLE_OAUTH_REDIRECT_URI=http://localhost:5173/calendar
```

For local service execution outside Docker, use `localhost:5433` in `DATABASE_URL`.

## Run With Docker Compose

```powershell
cd backend
docker compose up --build
```

Compose starts PostgreSQL, pushes the Prisma schema, and then starts all five services.

## Frontend Development

```powershell
cd frontend
pnpm install
pnpm dev
```

The frontend expects:

```env
VITE_API_BASE_URL=http://localhost:8080
```

## Backend Development

```powershell
cd backend
pnpm install
pnpm --filter @drivingschool/common prisma:generate
pnpm --filter @drivingschool/common prisma:db:push
pnpm build
```

Run a service locally:

```powershell
pnpm --filter @drivingschool/api-gateway dev
pnpm --filter @drivingschool/auth-service dev
pnpm --filter @drivingschool/identity-service dev
pnpm --filter @drivingschool/lesson-service dev
pnpm --filter @drivingschool/calendar-service dev
```

Seed the database:

```powershell
cd backend
pnpm seed
```

## Health Checks

```powershell
curl http://localhost:8080/health
curl http://localhost:8081/health
curl http://localhost:3001/health
curl http://localhost:3002/health
curl http://localhost:3003/health
```

Through the gateway:

```powershell
curl http://localhost:8080/auth/health
curl http://localhost:8080/users/health
curl http://localhost:8080/lessons/health
curl http://localhost:8080/calendar/health
```

## Example API Calls

Exchange a Firebase ID token for the app JWT:

```powershell
curl -X POST http://localhost:8080/auth/google `
  -H "Content-Type: application/json" `
  -d "{\"firebaseIdToken\":\"FIREBASE_ID_TOKEN\"}"
```

List users:

```powershell
curl http://localhost:8080/users `
  -H "Authorization: Bearer APP_JWT"
```

Create a lesson:

```powershell
curl -X POST http://localhost:8080/lessons `
  -H "Authorization: Bearer APP_JWT" `
  -H "Content-Type: application/json" `
  -d "{\"instructorId\":\"USER_ID\",\"studentId\":\"USER_ID\",\"startTime\":\"2026-06-10T09:00:00.000Z\",\"endTime\":\"2026-06-10T10:00:00.000Z\",\"status\":\"SCHEDULED\"}"
```

Create a Google OAuth URL:

```powershell
curl "http://localhost:8080/calendar/oauth/url?state=local" `
  -H "Authorization: Bearer APP_JWT"
```

Exchange a Google OAuth code:

```powershell
curl -X POST http://localhost:8080/calendar/oauth/token `
  -H "Authorization: Bearer APP_JWT" `
  -H "Content-Type: application/json" `
  -d "{\"code\":\"GOOGLE_AUTH_CODE\"}"
```

Check free/busy:

```powershell
curl -X POST http://localhost:8080/calendar/free-busy `
  -H "Authorization: Bearer APP_JWT" `
  -H "Content-Type: application/json" `
  -d "{\"timeMin\":\"2026-06-10T00:00:00.000Z\",\"timeMax\":\"2026-06-11T00:00:00.000Z\"}"
```

## Notes

- Firebase Firestore is not used.
- PostgreSQL is shared for now, but only backend services access it.
- The gateway routes `/auth`, `/users`, `/lessons`, and `/calendar` to internal services.
- The calendar service stores Google refresh tokens encrypted with a key derived from `JWT_SECRET`.
