# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

BillSphere is a billing-engine SaaS made of two independent npm apps, `Backend/` (Express 5 + TypeScript) and `Frontend/` (Next.js 15 App Router + Tailwind + TanStack Query + Zustand). There is no workspace tooling; run npm inside each app (the root `package.json` is empty). Most built features are the platform Super Admin console: businesses, plans, subscriptions, invoices and credit notes, payments, refunds, reports, settings, notifications.

`README.md` is partly stale: PostgreSQL is supported (not removed), there is no `docker-compose.yml`, there are no customer registration or customer dashboard pages, and Swagger UI at `/api/docs` is not mounted.

## Commands

Backend (port 4000, `.env` from `.env.example`):

```bash
npm run dev                  # API with watch; also runs the notification worker when Redis is enabled
npm run worker:notification  # standalone worker (set EMBED_NOTIFICATION_WORKER=false on the API)
npm run typecheck
npm run build
npm test                     # vitest; single file: npx vitest run tests/x.test.ts ; single case: -t "name"
```

Frontend (port 3000, `.env.local` from `.env.example`):

```bash
npm run dev
npm run typecheck
npm run build
npm run test:e2e             # single: npx playwright test tests/auth/login.spec.ts -g "TC04"
```

Current limitations:

- Vitest only picks up `tests/**/*.test.ts`. The billing integration tests are skipped unless `TEST_DATABASE_URL` points at a disposable database whose name contains "test" or "audit".
- `npm run build` uses `tsconfig.build.json` (CommonJS, without the unused `src/prisma`) so that `npm start` can run `dist/`.
- `npm run lint` in Frontend has no ESLint install or config behind it (`next lint` prompts interactively). Use `typecheck`.
- Playwright starts no servers. Run both apps first, and seed the admin the specs expect through `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` (credentials are hardcoded at the top of each spec).

## Backend architecture

`src/app.ts` `createApp(options)` is the composition root: it builds every service and router, and every dependency can be overridden through `options` for tests. `src/server.ts` initializes the DB and Redis, seeds the Super Admin, optionally embeds the worker, then listens. Admin routers are mounted twice, at `/api/admin/<x>` and `/api/v1/admin/<x>`; keep both. `/payments/refunds` must be mounted before `/payments`, and static routes go before `/:id`.

A module in `src/modules/` follows routes → controller → service → (repository) using `create*` factory functions. Some keep one folder per layer, others are flat files, and several admin services run SQL directly without a repository. Conventions:

- Controllers validate with Zod `.parse()`, are wrapped in `asyncHandler`, and reply with `sendSuccess` (`{ success, message, data }`).
- Errors are thrown as `AppError` subclasses (`utils/app-error.ts`) with a string `code`; `error.middleware.ts` formats them and `ZodError`s.
- Admin routers apply `authenticate`, `authorizeAccountTypes('SUPER_ADMIN')` and `authorizeRoles('SUPER_ADMIN')`. Tenant routes use `requireSameBusiness` instead.
- Mutations invalidate the dashboard cache (`admin-dashboard.cache.ts`) and emit notifications (`notifications/notification-events.service.ts`).

### Data layer

- All SQL is hand-written with `pg`. The schema is the idempotent DDL in `initializePostgresSchema` (`config/postgres-database.ts`), run at startup. Change the schema there, using `ADD COLUMN IF NOT EXISTS` for existing tables; there is no migration step.
- `src/prisma/`, `prisma.config.ts`, `migrations/` and `prisma-8.md` are unused Prisma scaffolding (placeholder `User`/`Post` models). Nothing in the app imports them.
- Auth code uses the `AuthDatabase` adapter, which mimics a Prisma-like API (`db.user.findUnique(...)`). It has two implementations: PostgreSQL (`postgres-database.ts`) and in-memory (`config/database.ts`). A new method or queried field must be added to both.
- The in-memory adapter is used when `NODE_ENV=test` or `DATABASE_URL` is unset. It covers auth only: other services receive `pool = null` and must handle it.

### Redis and email

Redis is optional (`ENABLE_REDIS=true`). Without it, caching is a no-op and enqueueing notifications throws. With it, BullMQ processes `notification-queue` and schedules expiry/reminder scans and daily/weekly summaries (`workers/notification.worker.ts`). Delivery goes through `src/services/email.service.ts` (Brevo SMTP or API key); `modules/auth/services/email.service.ts` is the auth-specific layer on top. All environment variables are declared and validated in `config/env.ts`.

## Frontend architecture

- All API calls go through `src/lib/api-client.ts` (`apiRequest`, or `apiFetchResponse` for file downloads). It attaches the bearer token, sends cookies, and on 401 does a single deduplicated refresh and retry. Refresh tokens are single-use and rotating, so do not call `/auth/refresh` any other way.
- The access token lives only in memory (`features/auth/store/auth.store.ts`); the refresh token is an HTTP-only cookie. There is no Next middleware: admin pages guard themselves client-side by rendering inside `components/admin/AdminLayoutShell.tsx`.
- A feature's data path is page → hook (`src/hooks/`) → API functions → `api-client`. API functions and types sit in two layouts: `lib/admin/` with `types/admin/` (businesses, plans, notifications) and `services/` with `types/` (invoices, subscriptions, reports). Auth is self-contained in `features/auth/`.
- `@/*` maps to `src/*`.
