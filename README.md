# BillSphere – Authentication Module

Commercial SaaS authentication module for **BillSphere – Billing Engine as a Service**.

The repository contains two completely independent applications:

```text
Billing System/
├── Frontend/          # Next.js (App Router), TypeScript, Tailwind CSS, TanStack Query, Zustand
├── Backend/           # Node.js, Express.js, TypeScript (temporary in-memory store; database to be connected later)
├── docker-compose.yml # Redis 7 (optional)
├── .gitignore
└── README.md
```

## Quick Start

### 1. Backend Setup

```bash
cd Backend
cp .env.example .env
npm install
npm run dev
```

- API Base URL: `http://localhost:4000/api/v1`
- Swagger UI: `http://localhost:4000/api/docs`
- Health Check: `http://localhost:4000/health`

> Note: All Prisma and PostgreSQL configuration has been removed for now. The backend runs against a temporary in-memory store ([database.ts](Backend/src/config/database.ts)) so accounts reset when the server restarts. Set `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD` in `Backend/.env` to bootstrap the `SUPER_ADMIN` user automatically on startup.

### 2. Frontend Setup

```bash
cd Frontend
cp .env.example .env.local
npm install
npm run dev
```

- App URL: `http://localhost:3000` (redirects directly to `/login`)
- Auth Routes: `/login`, `/register`, `/register/business`, `/register/customer`, `/forgot-password`
- Role Dashboards: `/dashboard/admin`, `/dashboard/business`, `/dashboard/customer`

## Testing

```bash
# Backend unit & integration tests (Vitest)
cd Backend
npm test

# Frontend end-to-end tests (Playwright)
cd Frontend
npm run test:e2e
```
