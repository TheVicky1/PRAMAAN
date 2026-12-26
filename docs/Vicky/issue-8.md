# Issue #8: Next.js + TypeScript Scaffold, Shared Contracts & Render PostgreSQL Schema

- **Issue:** [#8](https://github.com/TheVicky1/PRAMAAN/issues/8)
- **PR:** [#26](https://github.com/TheVicky1/PRAMAAN/pull/26) (forensic follow-up in [#28](https://github.com/TheVicky1/PRAMAAN/pull/28))
- **Assignee:** Vicky Patel (`@TheVicky1`)
- **Labels:** `priority:P0`, `area:infra`, `area:backend`, `owner:Vicky`
- **Status:** Completed & Merged (`main`)

---

## 1. Objective & Context
PRAMAAN has 4 teammates working simultaneously across frontend, backend AI pipelines, Agnipariksha evaluation, and infrastructure. To guarantee **zero blocking** between streams from Day 1, this issue established:
1. The reproducible **Next.js App Router + TypeScript (Strict) + Tailwind CSS v4 + ESLint + Vitest** project scaffold.
2. The single source-of-truth **TypeScript contract layer** (`src/types/pramaan.ts`) so frontend and Agnipariksha engineers can build against exact request/response shapes immediately.
3. The **Render PostgreSQL** 7-table schema, singleton connection pool with SSL auto-detection, and transactional migration runner (`npm run db:migrate`).
4. The **Render Blueprint** (`render.yaml`), documented `.env.example`, and operational health probe (`GET /api/health`).

---

## 2. Files Created & Modified

| File | Purpose |
| :--- | :--- |
| `package.json` & `package-lock.json` | Dependencies (`next`, `react`, `pg`, `zod`, `lucide-react`) and scripts (`dev`, `build`, `start`, `lint`, `typecheck`, `test`, `db:migrate`) |
| `tsconfig.json` | Strict TypeScript configuration with `@/*` path alias to `./src/*` |
| `next.config.ts` | Externalizes `pg` from server bundles (`serverExternalPackages: ["pg"]`) and pins `outputFileTracingRoot` |
| `postcss.config.mjs` | Tailwind CSS v4 PostCSS plugin setup |
| `eslint.config.mjs` | Next.js Core Web Vitals + TypeScript flat ESLint config |
| `vitest.config.ts` | Node-environment Vitest runner with `@/` alias resolution |
| `src/app/layout.tsx`, `globals.css`, `page.tsx` | Root App Router layout, Tailwind v4 styling, and initial PRAMAAN landing stub |
| `src/types/pramaan.ts` | Shared interfaces, 10-language map (`SUPPORTED_LANGUAGES`), and `resolveSarvamLanguageCode()` |
| `src/lib/db/schema.sql` | Idempotent 7-table PostgreSQL DDL + indexes |
| `src/lib/db/pool.ts` | Singleton `pg.Pool`, `dbQuery()` helper, and `checkDatabaseHealth()` |
| `src/lib/db/migrate.ts` | Transactional migration script auto-loading `.env.local` |
| `src/app/api/health/route.ts` | `GET /api/health` endpoint for Render readiness probes |
| `render.yaml` & `.env.example` | Render Web Service + PostgreSQL blueprint and documented env vars |
| `tests/pramaan-contracts.test.ts` & `tests/health.test.ts` | Unit tests for 10-language contracts, Odia quirk, schema tables, and health probe |

---

## 3. Architecture & Key Design Decisions

### A. Shared Contracts & 10-Language Map (`src/types/pramaan.ts`)
- **`SUPPORTED_LANGUAGES`**: Defines all 10 required Indian languages (`hi-IN`, `ta-IN`, `te-IN`, `kn-IN`, `ml-IN`, `bn-IN`, `mr-IN`, `gu-IN`, `pa-IN`, `od-IN`) with `englishName`, `nativeName`, and `scriptName`.
- **`resolveSarvamLanguageCode(code, endpoint)`**: Centralizes the documented Odia API quirk—returns `or-IN` when `endpoint === "stt"` (`saaras:v4`) and `od-IN` for `translate`, `tts`, and `llm`.
- **Domain Interfaces**: `OrganiserRecord`, `EventConfig`, `EventThemeConfig`, `CardRecord`, `PublicVerifyResponse`, `VoiceIntakeResponse`, `VoiceCorrectResponse`, `DocIntakeResponse`, `AgniparikshaVolunteer`, `AgniparikshaItem`, `AgniparikshaResult`, `PronunciationFix`, and `AgniparikshaStatsResponse`.

### B. Render PostgreSQL Schema (`src/lib/db/schema.sql`)
All 7 tables use `uuid` primary keys (`gen_random_uuid()`), strict `CHECK` constraints, and cascading foreign keys:
1. `organisers` — Organiser accounts (`email` unique, `password_hash`).
2. `events` — Event metadata, `theme_config` (`jsonb`), `logo_url`, `hashtag`, `social_handles`.
3. `cards` — Issued/pending/flagged/revoked/expired cards (`id` used as random QR UUID), `fields` (`jsonb`), `prism_confidence`, `flag_reasons` (`jsonb`), `approved_by`, `approved_at`.
4. `agnipariksha_volunteers` — Volunteer metadata with explicit `consent_publish_name` and `consent_publish_audio` booleans (default `false`).
5. `agnipariksha_items` — Ground-truth English + native-script items (`own_name`, `surname`, `parent_name`, `hometown`, `college`, `address`).
6. `agnipariksha_results` — Evaluation outcomes across `hear`, `read`, `write`, `say` (`auto_passed`, `owner_passed`, `suggested_respelling`, `respelling_accepted`).
7. `pronunciation_fixes` — Owner-accepted phonetic respellings queried by live TTS read-back and `/verify/[cardId]`.

### C. Connection Pooling & Health Probe (`pool.ts` & `/api/health`)
- Uses `globalThis.__pramaanDbPool` to avoid exhausting Render Postgres connections during Next.js hot reloads.
- Enables SSL (`rejectUnauthorized: false`) automatically for `render.com` URLs or `NODE_ENV === "production"`, unless `PGSSLMODE=disable` is set.
- `GET /api/health` returns:
  - `200 { status: "ok", database: "connected", latencyMs }` when Postgres responds to `SELECT 1`.
  - `200 { status: "degraded", database: "unconfigured" }` when `DATABASE_URL` is unset (unblocks local UI development without a DB).
  - `503 { status: "unhealthy", database: "error" }` when `DATABASE_URL` is configured but unreachable.

---

## 4. Fallbacks, Forensic Fixes & Edge Cases Handled
1. **TypeScript `.ts` Extension Error in `migrate.ts`:** Initial `import { getPool } from "./pool.ts"` failed `tsc --noEmit` (`TS5097`). Refactored `migrate.ts` to instantiate `Pool` directly from `pg` so both `tsc --noEmit` and `node --experimental-strip-types` succeed cleanly.
2. **Next.js Lockfile Root Warning:** Added `outputFileTracingRoot: path.resolve(__dirname)` in `next.config.ts` so `next build` always resolves the `PRAMAAN` workspace root even when parent directories contain unrelated lockfiles.
3. **`.env.local` Auto-Loading in `migrate.ts`:** Added `process.loadEnvFile(".env.local")` when `.env.local` exists so `npm run db:migrate` works seamlessly without extra dependencies.
4. **Git Hygiene:** Added `next-env.d.ts` to `.gitignore` so local builds never dirty the repository.

---

## 5. Downstream Usage Notes for Teammates
- **Abhinav (`#12`, `#13`, `#14`):** Import `VoiceIntakeResponse`, `DocIntakeResponse`, and `resolveSarvamLanguageCode` from `@/types/pramaan`, and `dbQuery` from `@/lib/db/pool`.
- **Harshita (`#15`, `#16`, `#17`, `#21`):** Build UI components against `EventConfig`, `CardRecord`, `PublicVerifyResponse`, and `SUPPORTED_LANGUAGES` in `@/types/pramaan`.
- **Mahak (`#18`, `#19`, `#22`, `#23`):** Use `AgniparikshaVolunteer`, `AgniparikshaItem`, `AgniparikshaResult`, `AgniparikshaStatsResponse`, and `PronunciationFix` from `@/types/pramaan`.

---

## 6. Verification & Proof
- `npm run lint` — passed (0 errors)
- `npm run typecheck` — passed (0 errors)
- `npm test` — `tests/pramaan-contracts.test.ts` (4 tests) and `tests/health.test.ts` (3 tests) passed (7/7)
- `npm run build` — production Next.js build succeeded cleanly
- GitHub Actions (`Node.js CI`, `CI Gate`, `Repo & Workflow Hygiene`, `Secret Scan (TruffleHog)`, `CodeQL (Actions)`, `Conventional PR Title`, `PR Size & Hygiene`) — all passed
