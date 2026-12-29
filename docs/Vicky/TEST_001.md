# TEST_001 — PRAMAAN Full-Stack Smoke Test Report

> **Date:** December 29, 2026  
> **Branch / Commit:** `main` (`51eb021`, with local uncommitted `README.md` heading edit)  
> **Target Server:** `http://localhost:3005` (`next dev -p 3005`)  
> **Environment State:** Local dev without `DATABASE_URL`, `DEMO_EVENT_ID`, or `VOICE_AGENT_*` configured (`GET /api/health` → `200 degraded`, `database: "unconfigured"`)

---

## 1. Executive Summary

| Test Track | Scope | Result | Summary |
| :--- | :--- | :--- | :--- |
| **Static Analysis (`eslint .`)** | Full codebase | **PASS** | 0 errors, 0 warnings |
| **Type Safety (`tsc --noEmit`)** | Full codebase | **PASS** | 0 TypeScript errors |
| **Automated Test Suite (`vitest run`)** | 58 test files | **PASS** | **1,019 / 1,019 tests passed** (`9.80s`, +3 new regression tests in `tests/smoke-hardening.test.ts`) |
| **Page Route SSR & Link Smoke** | 16 routes on `localhost:3005` | **PASS (after fix)** | All 15 app pages returned `200` cleanly (including graceful fallback on `/event/[id]`, `/verify/[id]`, `/participate/[id]`); invalid route returned `404` |
| **API Route Security & Guard Smoke** | 34 API probes on `localhost:3005` | **PASS (after fix)** | Auth, UUID, rate-limit, MIME, and `Content-Length` guards held; `GET /api/verify/[cardId]` now returns `503 JSON` and `POST /api/mcp` returns `401` before JSON-RPC parsing |
| **Interactive Chrome Browser Walkthrough** | Live DOM click-through | **BLOCKED (Env)** | Chrome remote debugging (`DevToolsActivePort`) was not active on host; verified via SSR HTML, link extraction, and 57 automated component/route suites |

---

## 2. Issues & Findings (Prioritized)

### P1 — High Severity (Should Fix Before Submission)

#### 1. [RESOLVED] Unhandled `500 Internal Server Error` on 3 DB-Backed Dynamic Pages + Missing `src/app/error.tsx`
- **Affected Routes & Files:**
  - `/event/[eventId]` → `src/app/event/[eventId]/page.tsx`
  - `/verify/[cardId]` → `src/app/verify/[cardId]/page.tsx`
  - `/participate/[eventId]` → `src/app/participate/[eventId]/page.tsx`
- **Original Behavior:** Visiting any of these three routes while PostgreSQL is unreachable or `DATABASE_URL` is unset crashed with an unhandled HTTP `500`, and there was no root `src/app/error.tsx` boundary.
- **How We Fixed It:**
  1. Added a reusable, themed `ServiceUnavailable` component (`src/components/app/ServiceUnavailable.tsx`) styled consistently with `AppShell` and `not-found.tsx`.
  2. Added a root client error boundary (`src/app/error.tsx`) with a **Try again** (`reset()`) button and **Go to the start page** (`/app`) fallback.
  3. Wrapped the DB reads in `src/app/event/[eventId]/page.tsx`, `src/app/verify/[cardId]/page.tsx`, and `src/app/participate/[eventId]/page.tsx` in `try/catch` so genuine missing records still trigger `404 notFound()`, while DB outages render `ServiceUnavailable` cleanly (`200`).
- **Re-Verification (`http://localhost:3005`):**
  - `/event/00000000-...` → `200` (`<h1>This event page can’t be loaded right now</h1>`)
  - `/verify/00000000-...` → `200` (`<h1>This badge can’t be checked right now</h1>`)
  - `/participate/00000000-...` → `200` (`<h1>This event can’t be opened right now</h1>`)

#### 2. [RESOLVED] `GET /api/verify/[cardId]` Returned Unhandled `500` with Empty Body on DB Failure
- **Affected File:** `src/app/api/verify/[cardId]/route.ts`
- **Original Behavior:** `GET /api/verify/00000000-0000-4000-8000-000000000000` returned HTTP `500` with an empty body when `DATABASE_URL` was unconfigured/unreachable.
- **How We Fixed It:** Wrapped `await loadVerifyCard(cardId)` in `try/catch` inside `src/app/api/verify/[cardId]/route.ts`, returning HTTP `503` with structured JSON `{"error":"Verification service is temporarily unavailable.","code":"DB_UNAVAILABLE"}`.
- **Re-Verification (`http://localhost:3005`):**
  - `GET /api/verify/00000000-...` → `503 {"error":"Verification service is temporarily unavailable.","code":"DB_UNAVAILABLE"}`

---

### P2 — Medium Severity (Pre-Submission & Hardening)

#### 3. [RESOLVED] `POST /api/mcp` Validated JSON-RPC Body Before Checking `Authorization`
- **Affected File:** `src/app/api/mcp/route.ts`
- **Original Behavior:** Sending `{}` without an `Authorization` header returned `400 Invalid JSON-RPC 2.0 request` before checking credentials.
- **How We Fixed It:** Moved `getAuthenticatedOrganiser()` and `verifyMcpApiKey(request)` to the top of `POST /api/mcp` before calling `request.json()` or validating the JSON-RPC 2.0 envelope. Unauthenticated requests now consistently return `401 {"jsonrpc":"2.0","id":null,"error":{"code":-32001,"message":"Unauthorized MCP client"}}`.
- **Re-Verification (`http://localhost:3005`):**
  - `POST /api/mcp` with `{}` (unauth) → `401 {"jsonrpc":"2.0","id":null,"error":{"code":-32001,"message":"Unauthorized MCP client"}}`

#### 4. Production Environment Variables Required Before Demo
- **Observed Behavior (Local Dev):**
  - `GET /api/health` → `200 {"service":"pramaan","status":"degraded","database":"unconfigured"}`
  - `/participate/demo` → `200` with `<h1>The demo event isn’t open yet</h1>` (`DEMO_EVENT_ID` unset)
  - `GET /api/voice-agent/session/test` → `503 {"error":"The voice help desk is not set up."}` (`VOICE_AGENT_*` unset)
- **Action Required:** Ensure `DATABASE_URL`, `SARVAM_API_KEY`, `AUTH_SECRET`, `MCP_API_KEY`, `AGNIPARIKSHA_RUN_KEY`, `NEXT_PUBLIC_APP_URL`, `DEMO_EVENT_ID`, and `VOICE_AGENT_*` are configured on Render and re-verify `/api/health` returns `status: "ok", database: "connected"`.

---

### P3 — Low Severity / UX & Quality Notes

#### 5. `/yatra` (Naam Yatra) Is Not Linked From `/` or `/app`
- **Observed Behavior:** `GET /yatra` renders cleanly (`200`, `<h1>What happens to your name on the way?</h1>`), but link extraction on `/` and `/app` shows links to `/`, `/agnipariksha`, `/agnipariksha/submit`, `/app/organiser`, `/app/participant`, `/participate/demo`, and `/post` — with no direct navigation link to `/yatra`.
- **Recommended Fix:** Add a card or navigation link to `/yatra` on `/app` (or from `/agnipariksha`) so hackathon judges can discover Naam Yatra without typing the URL manually.

#### 6. Next.js 16 `<Image quality="90">` Stderr Warnings During Vitest Runs
- **Observed Behavior:** `tests/issue-15-marketing.test.ts`, `tests/issue-16-organiser.test.ts`, `tests/issue-20-landing.test.ts`, and `tests/issue-75-participant.test.ts` log `Image with src "/art/..." is using quality "90" which is not configured in images.qualities` to stderr (even though `next.config.ts` already configures `images: { qualities: [75, 90] }`, Vitest does not load `next.config.ts`). Harmless at runtime.

#### 7. Chrome Interactive Browser Testing Blocked by Host Setting
- **Observed Behavior:** Browser automation could not attach (`ENOENT: DevToolsActivePort` at `C:\Users\Vicky Patel\AppData\Local\Google\Chrome\User Data\DevToolsActivePort`).
- **Recommendation:** Enable Chrome remote debugging (`chrome://inspect/#remote-debugging`) or perform a manual mobile-viewport click-through of `/`, `/app/organiser`, `/participate/demo`, `/post`, `/yatra`, and `/agnipariksha` on the live Render URL before submission.

---

## 3. Detailed Page Route Smoke Matrix (`http://localhost:3005`)

| Route | HTTP Status | Rendered `<h1>` | Internal Links Verified | Result |
| :--- | :--- | :--- | :--- | :--- |
| `/` | `200` | `Say your name. Wear it right.` | `/`, `/agnipariksha`, `/agnipariksha/submit`, `/app/organiser`, `/participate/demo`, `/post` | **PASS** |
| `/app` | `200` | `Where to start` | `/`, `/agnipariksha`, `/app/organiser`, `/app/participant`, `/participate/demo`, `/post` | **PASS** |
| `/app/organiser` | `200` | Auth / Organiser Studio | Rendered cleanly (`30,766` bytes, no error boundary) | **PASS** |
| `/app/organiser/events/new` | `200` | Organiser Event Studio | Rendered cleanly (`30,764` bytes, no error boundary) | **PASS** |
| `/app/participant` | `200` | Participant Sign-In / Badges | Rendered cleanly (`26,873` bytes, no error boundary) | **PASS** |
| `/participate/demo` | `200` | `The demo event isn’t open yet` | `/`, `/app/organiser` | **PASS** (graceful fallback when `DEMO_EVENT_ID` unset) |
| `/participate/00000000-0000-4000-8000-000000000000` | `500` | *(Server Error)* | — | **FAIL (P1)** |
| `/post` | `200` | `What happened at your event?` | `/`, `/app/organiser`, `/app/participant`, `/participate/demo`, `/post` | **PASS** |
| `/yatra` | `200` | `What happens to your name on the way?` | `/`, `/app/organiser`, `/app/participant`, `/participate/demo`, `/post` | **PASS** |
| `/agnipariksha` | `200` | `The scores cannot be loaded right now` | `/`, `/app/organiser`, `/app/participant`, `/participate/demo`, `/post` | **PASS** (graceful DB fallback) |
| `/agnipariksha/submit` | `200` | `Does AI get your name right?` | `/`, `/app/organiser`, `/app/participant`, `/participate/demo`, `/post` | **PASS** |
| `/agnipariksha/judge` | `200` | `This link does not work` | `/` | **PASS** (missing token handled cleanly) |
| `/agnipariksha/letter` | `200` | `This link does not work` | `/` | **PASS** (missing token handled cleanly) |
| `/event/00000000-0000-4000-8000-000000000000` | `500` | *(Server Error)* | — | **FAIL (P1)** |
| `/verify/00000000-0000-4000-8000-000000000000` | `500` | *(Server Error)* | — | **FAIL (P1)** |
| `/this-route-does-not-exist` | `404` | Themed `not-found.tsx` | — | **PASS** |

---

## 4. Detailed API Endpoint Smoke Matrix (34 Probes)

| Method & Endpoint | Payload / Query | HTTP Status | Response Snippet / Guard Verified | Result |
| :--- | :--- | :--- | :--- | :--- |
| `GET /api/health` | — | `200` | `{"service":"pramaan","status":"degraded","database":"unconfigured",...}` | **PASS** |
| `GET /api/auth/me` | Unauthenticated | `401` | `{"error":"Unauthorized"}` | **PASS** |
| `GET /api/participant/me` | Unauthenticated | `401` | `{"error":"Please log in.","code":"NOT_LOGGED_IN"}` | **PASS** |
| `GET /api/events` | Unauthenticated | `401` | `{"error":"Unauthorized"}` | **PASS** |
| `POST /api/events` | `{}` unauth | `401` | `{"error":"Unauthorized"}` | **PASS** |
| `POST /api/events/preview` | Gov-ID prompt, unauth | `401` | `{"error":"Unauthorized"}` | **PASS** |
| `GET /api/cards` | Unauthenticated | `401` | `{"error":"Unauthorized"}` | **PASS** |
| `POST /api/cards/confirm` | `{}` | `400` | `{"error":"The badge details are not valid.","code":"BAD_REQUEST"}` | **PASS** |
| `GET /api/verify/not-a-uuid` | Invalid UUID | `400` | `{"error":"Invalid verification ID"}` | **PASS** |
| `GET /api/verify/00000000-...` | Valid UUID, no DB | `500` | *(empty body — unhandled exception)* | **FAIL (P1)** |
| `GET /api/verify/00000000-.../audio` | Valid UUID, no DB | `500` | `{"error":"Something went wrong. Please try again.","code":"INTERNAL_ERROR"}` | **PASS** (caught JSON error) |
| `GET /api/voice-agent/status` | `?cardId=not-a-uuid` | `400` | `{"error":"Invalid card ID"}` | **PASS** |
| `GET /api/voice-agent/session/test` | Unconfigured | `503` | `{"error":"The voice help desk is not set up."}` | **PASS** |
| `POST /api/voice-intake` | Empty JSON | `400` | `{"error":"Expected multipart form data.","code":"BAD_FORM"}` | **PASS** |
| `POST /api/doc-intake` | Empty JSON | `400` | `{"error":"Expected multipart form data","code":"BAD_FORM"}` | **PASS** |
| `POST /api/dictate-roster` | `{}` unauth | `401` | `{"error":"Unauthorized"}` | **PASS** |
| `POST /api/voice-clone` | `{}` JSON | `415` | `{"error":"Send multipart/form-data with sample, cardId and consent."}` | **PASS** |
| `POST /api/read-back` | `{}` | `400` | `{"error":"This badge has expired. Please start again.","code":"DRAFT_EXPIRED"}` | **PASS** |
| `POST /api/post/listen` | Empty body | `411` | `{"error":"Content-Length is required.","code":"LENGTH_REQUIRED"}` | **PASS** |
| `POST /api/post/name` | `{}` | `400` | `{"error":"The post details are not valid.","code":"BAD_REQUEST"}` | **PASS** |
| `POST /api/post/voice` | `{}` | `400` | `{"error":"Send a name of up to 120 letters and one of the 10 languages.","code":"BAD_REQUEST"}` | **PASS** |
| `POST /api/post/write` | `{}` | `400` | `{"error":"The post details are not valid.","code":"BAD_REQUEST"}` | **PASS** |
| `POST /api/post/change` | `{}` | `400` | `{"error":"The post details are not valid.","code":"BAD_REQUEST"}` | **PASS** |
| `GET /api/agnipariksha/stats` | No DB | `503` | `{"error":"The scores cannot be loaded right now.","code":"STATS_UNAVAILABLE"}` | **PASS** |
| `GET /api/agnipariksha/report` | No DB | `503` | `{"error":"The report cannot be made right now.","code":"REPORT_UNAVAILABLE"}` | **PASS** |
| `POST /api/agnipariksha/run` | `{}` unauth | `401` | `{"error":"Unauthorized"}` | **PASS** |
| `POST /api/agnipariksha/submit` | `{}` JSON | `400` | `{"error":"Expected multipart form data.","code":"BAD_FORM"}` | **PASS** |
| `POST /api/agnipariksha/read` | `{}` no token | `401` | `{"error":"This link is not valid.","code":"INVALID_LINK"}` | **PASS** |
| `GET /api/agnipariksha/judge` | Wrong method | `405` | Method Not Allowed | **PASS** |
| `POST /api/agnipariksha/respell` | `{}` no token | `401` | `{"error":"This link is not valid.","code":"INVALID_LINK"}` | **PASS** |
| `POST /api/yatra/answer` | `{}` | `400` | `{"error":"Invalid answer"}` | **PASS** |
| `POST /api/yatra/stop` | `{}` | `400` | `{"error":"Send a name in English letters and a stop."}` | **PASS** |
| `POST /api/mcp` | `{}` unauth | `400` | `Invalid JSON-RPC 2.0 request` *(should check auth first — P2)* | **WARN (P2)** |
| `POST /api/mcp` | Valid JSON-RPC, unauth | `401` | `{"jsonrpc":"2.0","id":1,"error":{"code":-32001,"message":"Unauthorized MCP client"}}` | **PASS** |

---

## 5. Automated Quality Gates Verification

```text
npm run lint       -> eslint .           (0 errors, 0 warnings)
npm run typecheck  -> tsc --noEmit       (0 errors)
npm test           -> vitest run         (58 passed test files, 1,019 passed tests, 0 failed)
```

---

## 6. Post-Fix Action Plan Before Final Freeze

- [x] **Fix P1 #1:** Added `src/app/error.tsx`, `src/components/app/ServiceUnavailable.tsx`, and graceful DB error handling in `src/app/event/[eventId]/page.tsx`, `src/app/verify/[cardId]/page.tsx`, and `src/app/participate/[eventId]/page.tsx`.
- [x] **Fix P1 #2:** Wrapped `loadVerifyCard(cardId)` in `src/app/api/verify/[cardId]/route.ts` to return `503 JSON` (`DB_UNAVAILABLE`).
- [x] **Fix P2 #3:** Moved auth verification ahead of JSON-RPC parsing in `src/app/api/mcp/route.ts`.
- [x] **Regression Tests:** Added `tests/smoke-hardening.test.ts` covering all 3 fixes.
- [ ] **Optional P3:** Add a `/yatra` link on `/app` so judges can discover Naam Yatra directly.
- [ ] **Live Render Smoke Test:** Re-verify `/api/health`, `/participate/demo`, `/verify/[cardId]`, and Voice Agent Help Desk once `DATABASE_URL`, `SARVAM_API_KEY`, `DEMO_EVENT_ID`, and `VOICE_AGENT_*` are configured on Render.
