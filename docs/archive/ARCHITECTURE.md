# PRAMAAN — System Architecture & API Contracts

> **Stack:** Next.js 15 (App Router) · React 19 · TypeScript 5 (Strict) · Tailwind CSS v4 · Vitest  
> **Hosting & Database:** Render Web Service + Render PostgreSQL (`pg`)  
> **Architectural Goal:** Clean modular boundaries and typed contracts (`src/types/pramaan.ts`) so all 4 team members develop in parallel with zero blocking.

---

## 1. High-Level Layered Architecture

```text
+-----------------------------------------------------------------------------+
|                      CLIENT LAYER (Next.js App Router)                      |
|  - Marketing Wrapper (/)            - Organiser Studio (/app/organiser)     |
|  - Public Event (/event/[eventId])  - Participant Flow (/participate/[id])  |
|  - QR Verify (/verify/[cardId])     - Agnipariksha (/agnipariksha/*)        |
+-----------------------------------------------------------------------------+
                                       │
                   REST / JSON + HttpOnly HMAC Session Cookie
                                       │
+-----------------------------------------------------------------------------+
|                    API & DOMAIN LAYER (src/app/api & src/lib)               |
|  - Auth & Session (scrypt + HMAC-SHA256)   - Gov-ID Guard & Rate Limiter    |
|  - Sarvam Core 6 SDK (src/lib/sarvam/)     - Add-On 5 & Cowork MCP (/mcp)   |
+-----------------------------------------------------------------------------+
                                       │
                          pg.Pool (SSL auto-configured)
                                       │
+-----------------------------------------------------------------------------+
|                     PERSISTENCE LAYER (Render PostgreSQL)                   |
|  - organisers, events, cards, pronunciation_fixes                           |
|  - agnipariksha_volunteers, agnipariksha_items, agnipariksha_results        |
+-----------------------------------------------------------------------------+
```

---

## 2. Repository & Folder Structure

```text
PRAMAAN/
├── .github/
│   ├── workflows/                    # ci.yml (CI Gate, Node.js CI), pr-checks.yml, security.yml
│   ├── ISSUE_TEMPLATE/               # bug_report.yml, feature_request.yml, config.yml
│   ├── PULL_REQUEST_TEMPLATE.md      # Standard PR proof & checklist
│   ├── dependabot.yml                # Automated GitHub Actions updates
│   └── trufflehog-exclude.txt        # Documented placeholder exclusions
├── docs/
│   ├── archive/                      # Master specs (PRD, ARCHITECTURE, SYSTEM_DESIGN, DATA_MODEL, etc.)
│   ├── Vicky/                        # Vicky's per-issue logs (issue-8.md, issue-9.md, issue-10.md, ...)
│   ├── Abhinav/                      # Abhinav's per-issue logs (issue-<N>.md)
│   ├── Harshita/                     # Harshita's per-issue logs (issue-<N>.md)
│   └── Mahak/                        # Mahak's per-issue logs (issue-<N>.md)
├── src/
│   ├── app/
│   │   ├── page.tsx                  # Wrapper / Marketing Landing Page (Abhinav + Harshita)
│   │   ├── layout.tsx & globals.css  # Root App Router layout & Tailwind v4 styles
│   │   ├── app/organiser/            # Organiser Dashboard & Review Queue (Harshita)
│   │   ├── event/[eventId]/          # Public Event Landing Page for social shares (Harshita)
│   │   ├── participate/[eventId]/    # No-login Participant Voice/Doc Flow (Harshita)
│   │   ├── verify/[cardId]/          # Public QR Verification + Hear Name (Harshita)
│   │   ├── agnipariksha/             # Scoreboard, Submit, Judge Pages (Mahak)
│   │   └── api/
│   │       ├── health/               # GET /api/health (Vicky — Issue #8)
│   │       ├── auth/                 # POST register, login, logout; GET me (Vicky — Issue #10)
│   │       ├── events/               # GET/POST events; GET events/[eventId] (Vicky — Issue #10)
│   │       ├── cards/                # GET cards; PATCH cards/[cardId] (Vicky — Issue #10)
│   │       ├── cards/confirm/        # POST save a signed voice draft (Abhinav — Issue #12)
│   │       ├── verify/[cardId]/      # GET public server-side verification (Vicky — Issue #10)
│   │       ├── verify/[cardId]/audio/ # GET "Hear this name" as WAV (Abhinav — Issue #12)
│   │       ├── voice-intake/         # Saaras -> 105B -> Mayura -> Bulbul (Abhinav — Issue #12)
│   │       ├── voice-correct/        # Voice correction loop (Abhinav — Issue #12)
│   │       ├── doc-intake/           # Doc AI -> Delete -> Prism -> Token Factory (Abhinav — #13)
│   │       ├── dictate-roster/       # Dictate bulk roster endpoint (Abhinav — Issue #14)
│   │       ├── voice-clone/          # Content Studio voice clone (Abhinav — Issue #14)
│   │       ├── agnipariksha/         # submit, run, judge, stats (Mahak — #18, #22, #23)
│   │       ├── voice-agent/          # Voice Agent status lookup tool (Mahak — Issue #19)
│   │       └── mcp/                  # Cowork MCP server connector (Vicky — Issue #11)
│   ├── lib/
│   │   ├── auth/session.ts           # scrypt password hashing + HMAC-SHA256 cookies (Vicky)
│   │   ├── db/
│   │   │   ├── pool.ts               # Render Postgres singleton pool & checkDatabaseHealth()
│   │   │   ├── schema.sql            # Idempotent 7-table PostgreSQL DDL
│   │   │   └── migrate.ts            # Migration runner (npm run db:migrate)
│   │   ├── mcp/
│   │   │   └── server.ts             # Cowork MCP tool definitions & SQL executor (Issue #11)
│   │   ├── sarvam/
│   │   │   ├── client.ts             # Shared HTTP client, timeouts, retries, SarvamApiError
│   │   │   ├── saaras.ts             # saaras:v4 STT (Odia od-IN -> or-IN)
│   │   │   ├── document-ai.ts        # /doc-ai/v1/extract
│   │   │   ├── llm.ts                # sarvam-105b (reasoning_effort="none")
│   │   │   ├── mayura.ts             # translate & transliterate
│   │   │   ├── prism.ts              # /v2/systemone + classifyPrismBand()
│   │   │   ├── bulbul.ts             # bulbul:v4-flash TTS (<= 2,500 chars)
│   │   │   └── index.ts              # Unified barrel exports
│   │   └── safety/
│   │       └── gov-id-guard.ts       # Gov-ID lookalike blocker & UUID validator
│   ├── components/
│   │   ├── marketing/                # Landing page sections (Abhinav + Harshita)
│   │   ├── card/                     # Dual-script ID card + QR + Social share (Harshita)
│   │   ├── voice/                    # Mic recorder, audio player, Voice Agent (Harshita/Mahak)
│   │   └── agnipariksha/             # Consent form, Judge UI, Scoreboard charts (Mahak)
│   └── types/
│       └── pramaan.ts                # Shared TypeScript interfaces & language codes (Vicky)
├── scripts/
│   ├── day1-smoke.ts                 # Section 12 Day-1 Sarvam API smoke test (npm run smoke:day1)
│   └── verify-prod.ts                # Production /api/health + /api/mcp probe (npm run verify:prod)
├── tests/                            # Vitest unit & integration test suites
├── render.yaml                       # Render Web Service + PostgreSQL blueprint
└── .env.example                      # Required env vars (no secrets committed)
```

---

## 3. Shared Language Map (10 Indian Languages)
All Indian-language text is sent in **native script** (Sarvam docs note romanised text degrades quality).

| Language | Standard Code | Realtime STT (`saaras:v4`) | Script |
| :--- | :--- | :--- | :--- |
| Hindi | `hi-IN` | `hi-IN` | Devanagari |
| Tamil | `ta-IN` | `ta-IN` | Tamil |
| Telugu | `te-IN` | `te-IN` | Telugu |
| Kannada | `kn-IN` | `kn-IN` | Kannada |
| Malayalam | `ml-IN` | `ml-IN` | Malayalam |
| Bengali | `bn-IN` | `bn-IN` | Bengali |
| Marathi | `mr-IN` | `mr-IN` | Devanagari |
| Gujarati | `gu-IN` | `gu-IN` | Gujarati |
| Punjabi | `pa-IN` | `pa-IN` | Gurmukhi |
| **Odia** | **`od-IN`** | **`or-IN`** | Odia |

> Enforced automatically by `resolveSarvamLanguageCode(code, endpoint)` in `src/types/pramaan.ts`.

---

## 4. Non-Blocking Parallel Collaboration Strategy
- **Contract-First Development:** All API payloads and UI props import from `src/types/pramaan.ts`. Frontend streams (`Harshita`, `Abhinav`, `Mahak`) can develop with typed mocks until live routes land.
- **Zero File Contention:** Each contributor owns isolated route folders and component directories (`components/marketing/`, `components/card/`, `components/agnipariksha/`, `lib/sarvam/`, `app/api/*`).
- **Graceful Degradation:** `/api/health` returns `200 degraded` when `DATABASE_URL` is unset, and `POST /api/events` falls back to `DEFAULT_THEME` when `SARVAM_API_KEY` is unset—allowing local UI work without cloud credentials.
