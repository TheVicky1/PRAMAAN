# Issue #8: Next.js + TypeScript Scaffold, Shared Contracts & Render PostgreSQL Schema

- **Assignee:** Vicky Patel (`@TheVicky1`)
- **PR:** #26
- **Status:** Completed

## What Was Solved
Initialized the Next.js (App Router) + TypeScript + Tailwind CSS v4 + Vitest foundation, defined all shared TypeScript contracts in `src/types/pramaan.ts`, created the Render PostgreSQL schema (`7` tables) and migration runner, added `render.yaml` and `.env.example`, and implemented `GET /api/health`.

## Approach & How It Was Solved
- **Shared Contracts (`src/types/pramaan.ts`):** Defined `SUPPORTED_LANGUAGES` (all 10 Indian languages), `resolveSarvamLanguageCode()` (handling Odia `or-IN` for STT vs `od-IN` for TTS/Translate/LLM), `EventConfig`, `CardRecord`, `PublicVerifyResponse`, `VoiceIntakeResponse`, `DocIntakeResponse`, and all Agnipariksha + `PronunciationFix` types so all 4 teammates can build in parallel.
- **Database Layer (`src/lib/db/`):**
  - `schema.sql`: Idempotent DDL for `organisers`, `events`, `cards`, `agnipariksha_volunteers`, `agnipariksha_items`, `agnipariksha_results`, and `pronunciation_fixes` with indexes.
  - `pool.ts`: Singleton `pg.Pool` with automatic SSL detection for Render PostgreSQL and `checkDatabaseHealth()`.
  - `migrate.ts`: Transactional schema migration script runnable via `npm run db:migrate`.
- **Health Endpoint (`src/app/api/health/route.ts`):** Returns `200 ok` when connected, `200 degraded` when `DATABASE_URL` is unconfigured (for local frontend dev), and `503 unhealthy` when configured DB is unreachable.

## Fallbacks & Edge Cases Handled
- **TypeScript `.ts` import in `migrate.ts`:** Replaced relative `.ts` import with a self-contained `Pool` setup so `tsc --noEmit` passes without `allowImportingTsExtensions` while `node --experimental-strip-types` runs cleanly.
- **`next build` lockfile root inference:** Added `outputFileTracingRoot` in `next.config.ts` and ignored `next-env.d.ts` in `.gitignore`.

## Verification & Proof
- `npm run lint` — passed (0 errors)
- `npm run typecheck` — passed (0 errors)
- `npm test` — 2 test files, 7 tests passed (`tests/pramaan-contracts.test.ts`, `tests/health.test.ts`)
- `npm run build` — production Next.js build succeeded cleanly
