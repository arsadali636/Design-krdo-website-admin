# DesignKardo

India-focused architecture and interior design marketplace monorepo.

## Workspace Layout

- `apps/web` — Customer Website (Next.js App Router, planned)
- `apps/admin` — Admin Dashboard (Next.js App Router, planned)
- `apps/api` — Backend API (NestJS, planned)
- `apps/worker` — Background Worker (BullMQ + Redis, planned)
- `packages/db` — Shared Prisma schema, migrations, and database client
- `packages/shared-types` — Shared TypeScript domain contracts and DTO types
- `packages/validation` — Shared Zod validation schemas
- `packages/ui` — Shared UI components

## Local Infrastructure

1. Copy environment variables:
   ```bash
   cp .env.example .env
   ```
2. Start PostgreSQL and Redis:
   ```bash
   docker compose up -d
   ```
3. Optional: Start MinIO for local S3-compatible object storage (emulating Cloudflare R2):
   ```bash
   docker compose --profile storage up -d
   ```
4. Install dependencies and verify workspace:
   ```bash
   pnpm install
   pnpm typecheck
   ```
