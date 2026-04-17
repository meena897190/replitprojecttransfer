# Workspace

## Overview

pnpm workspace monorepo using TypeScript. The project now includes Quantum Help Desk Systems, a blank-start multi-tenant hospital management SaaS. The app starts with an empty database; the first action is manual Super Admin signup. No seed data, demo users, default hospitals, sample patients, sample medicines, sample bills, or preloaded chats are created.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Realtime**: Socket.IO notifications for appointment, inventory, billing, and chat events
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), generated from OpenAPI
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)
- **Frontend**: React + Vite + Tailwind

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- `pnpm --filter @workspace/api-server run dev` — run API server locally
- `pnpm --filter @workspace/quantum-help-desk run dev` — run the web app locally

## Quantum Help Desk Systems

- Frontend artifact: `artifacts/quantum-help-desk`
- Backend service: `artifacts/api-server`
- Database schema: `lib/db/src/schema/index.ts`
- API contract: `lib/api-spec/openapi.yaml`

### Product behavior

- Manual Super Admin signup only; Super Admin accounts are never seeded.
- Super Admin creates hospitals manually, then assigns users to hospitals.
- Tenant data is isolated with `hospitalId` on hospital-scoped tables.
- Admins and hospital users are restricted to their assigned hospital.
- Hospital, patient, prescription, bill, medicine, appointment, and user IDs are visible in the UI for admin workflows.
- Super Admin can delete existing hospitals and records from the UI; hospital deletion also removes hospital-scoped data.
- Pharmacy inventory prevents billing against expired, missing, or insufficient stock medicines.
- Billing from prescriptions automatically reduces inventory.
- Analytics are calculated from real database records; blank databases return no-data states.
- AI triage can analyze selected patient and prescription context plus submitted symptoms.

See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details.
