# Issue #10: Organiser Auth, Event CRUD (Prompt-to-Template), Card Approval APIs & Safety Guardrails

- **Assignee:** Vicky Patel (`@TheVicky1`)
- **Status:** Completed

## What Was Solved
Implemented organiser authentication (`scrypt` + HMAC-SHA256 `HttpOnly` session cookies), Event CRUD with Sarvam 105B prompt-to-template generation, Card listing & approve/revoke/flag APIs, the public server-side QR verification API (`/api/verify/[cardId]`), and the government ID lookalike blocker.

## Approach & How It Was Solved
- **Safety Guardrails (`src/lib/safety/gov-id-guard.ts`):** `assertNotGovIdLookalike()` normalizes punctuation/whitespace and blocks Aadhaar, UIDAI, PAN, Passport, Voter ID, EPIC, Driving Licence, Ration Card, and Government ID requests with `400 GOV_ID_BLOCKED`. Also provides `isValidUuid()` for strict route param validation.
- **Session Auth (`src/lib/auth/session.ts` & `src/app/api/auth/*`):** Zero-dependency `node:crypto` (`scryptSync`, `timingSafeEqual`, HMAC-SHA256 signed `pramaan_session` cookie) powering `/api/auth/register`, `/api/auth/login`, `/api/auth/logout`, and `/api/auth/me`.
- **Events (`src/app/api/events/*`):** `POST /api/events` enforces auth + gov-ID guard + calls Sarvam `105B` (`chatComplete`) to generate `themeConfig`, while `GET /api/events/[eventId]` serves public event metadata.
- **Cards & Public Verify (`src/app/api/cards/*`, `src/app/api/verify/[cardId]/route.ts`):** Enforces organiser ownership before approving/revoking/flagging cards, and exposes only `PublicVerifyResponse` on `/api/verify/[cardId]` without leaking internal fields.

## Fallbacks & Edge Cases Handled
- **105B Theme Generation Fallback:** If `SARVAM_API_KEY` is unset or `105B` returns non-JSON, `generateThemeFromPrompt()` falls back to a clean default theme (`#1d4ed8` / `#f59e0b` / `modern`).
- **Invalid UUID Protection:** All dynamic routes (`[eventId]`, `[cardId]`) validate UUID format up front and return `400` before querying PostgreSQL.

## Verification & Proof
- `npm run lint` — passed
- `npm run typecheck` — passed
- `npm test` — 4 test files, 25 tests passed
- `npm run build` — production Next.js build succeeded cleanly
