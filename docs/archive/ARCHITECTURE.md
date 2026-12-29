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
│   │       ├── cards/confirm/        # POST save a signed draft (Harshita — Issue #17)
│   │       ├── verify/[cardId]/      # GET public server-side verification (Vicky — Issue #10)
│   │       ├── verify/[cardId]/audio/ # GET "Hear this name" as WAV (Abhinav — Issue #12)
│   │       ├── voice-intake/         # Saaras -> 105B -> Mayura -> Bulbul (Abhinav — Issue #12)
│   │       ├── voice-correct/        # Voice correction loop (Abhinav — Issue #12)
│   │       ├── doc-intake/           # Doc AI -> Delete -> Prism -> Token Factory (Abhinav — #13)
│   │       ├── dictate-roster/       # Dictate bulk roster endpoint (Abhinav — Issue #14)
│   │       ├── voice-clone/          # Content Studio voice clone (Abhinav — Issue #14)
│   │       ├── read-back/            # Signed Bulbul TTS read-back audio
│   │       ├── post/                 # Post Studio APIs: listen, name, voice, write, change
│   │       ├── participant/          # Participant auth & saved cards (register, login, logout, me, cards)
│   │       ├── agnipariksha/         # submit, run, read, judge, respell, accept, stats, report, audio
│   │       ├── voice-agent/          # Voice Agent status lookup & session proxy (Mahak — Issue #19)
│   │       ├── yatra/                # Naam Yatra answer & stop routes
│   │       └── mcp/                  # Cowork MCP server connector (Vicky — Issue #11)
│   ├── lib/
│   │   ├── agnipariksha/             # runner, read, judge, judge-http, judge-link, match, gap, items, report, respell, stats, submit
│   │   ├── auth/                     # session.ts (scrypt + HMAC-SHA256 cookies) & signed-token.ts
│   │   ├── db/                       # pool.ts, schema.sql (9 tables), migrate.ts
│   │   ├── events/                   # limits, links, logo, public-event, site-origin, theme, verify-card
│   │   ├── helpdesk/                 # session.ts (Voice Agent proxy) & status.ts
│   │   ├── intake/                   # voice-pipeline, doc-intake, doc-fields, confirm, save-card, draft-token, guards, content-length, voice-http
│   │   ├── mcp/server.ts             # Cowork MCP tool definitions & SQL executor
│   │   ├── participant/              # cards, claim, http, session
│   │   ├── post/                     # writer, names, gender, posts, share, http
│   │   ├── roster/                   # dictate-roster & name-preservation
│   │   ├── safety/                   # gov-id-guard.ts & bad-input.ts
│   │   ├── sarvam/                   # Core 6 + Add-On 5 wrappers (client, saaras, document-ai, llm, mayura, prism, bulbul, dictate, token-factory, voices, index)
│   │   ├── voice/                    # clone-voice, hello, name-audio
│   │   ├── yatra/                    # answers, engine, names, saved, stops
│   │   ├── fonts.ts & languages.ts & site-metadata.ts
│   ├── components/
│   │   ├── marketing/                # Harshita's 3D campus Hero, LanguageShowcase, SharePost, SafetySection, FaqFooter, SarvamSection, NameBreaks
│   │   ├── app/                      # AppShell, SiteHeader, AuthForm, MeStrip, me.ts, NextStep, QrCode, platform-links
│   │   ├── organiser/                # AuthPanel, EventStudio, ReviewQueue, BadgePreview, Design/Detail/LogoPickers, ShareLink
│   │   ├── participant/              # ParticipantHome, MyBadges, SaveBadge, claims, links
│   │   ├── participate/              # ParticipantFlow, LanguageStep, SpeakStep, CheckStep, SentStep, LetterUpload, RecordButton, TypeForm
│   │   ├── card/                     # IdCard, CardDownloads, HearName, VerifyResult, SharePicture, SocialShareKit, captions, export
│   │   ├── post/                     # Studio, StudioPage, TalkStep, QuestionStep, ChooseStep, FinishStep, PostPreview, TalkingPost, MovingPost, PictureEditor
│   │   ├── helpdesk/                 # HelpDesk.tsx & call.ts
│   │   ├── agnipariksha/             # SubmitFlow, JudgeFlow, Scoreboard, LetterCheck, FixPicker, ClipButton, PageFrame
│   │   └── yatra/                    # Yatra, RouteMap, StationBoard, OnePersonBadge, Homecoming
│   ├── vendor/
│   │   └── sarvam-voice-agents.js    # Vendored Sarvam Voice Agents browser SDK (+ .d.ts, .LICENSE)
│   └── types/
│       └── pramaan.ts                # Shared TypeScript interfaces & language codes
├── scripts/
│   ├── day1-smoke.ts                 # Section 12 Day-1 Sarvam API smoke test (npm run smoke:day1)
│   ├── agnipariksha-run.ts           # Agnipariksha batch runner CLI (npm run agnipariksha:run)
│   ├── break-test.ts                 # Name-breaking evaluation CLI (npm run break:test)
│   ├── yatra-record.ts               # Naam Yatra audio recording helper (npm run yatra:record)
│   └── verify-prod.ts                # Production /api/health + /api/mcp probe (npm run verify:prod)
├── tests/                            # 57 Vitest unit & integration test suites
├── render.yaml                       # Render Web Service + PostgreSQL blueprint
└── .env.example                      # Required env vars (no secrets committed)
```

---

## 2a. Complete App Router Pages (17 Pages)

| Route | Purpose |
| :--- | :--- |
| `/` | Marketing landing page (3D engraved campus Hero, 10-language showcase, share preview, safety, FAQ) |
| `/app` | Platform start shell linking all modules |
| `/app/organiser`, `/app/organiser/events/new`, `/app/organiser/events/[eventId]` | Organiser sign-in, 1-line prompt studio and card Review Queue (Dictate roster is API only, no screen yet) |
| `/app/participant`, `/app/participant/post/[cardId]` | Participant account badge locker & badge-linked Post Studio |
| `/event/[eventId]` | Public event landing page (social share destination) |
| `/participate/[eventId]`, `/participate/demo` | Zero-login mobile voice/document badge intake & read-back flow |
| `/verify/[cardId]` | Public server-side QR verification & *"Hear this name"* page |
| `/post` | Standalone Post Studio (20s voice-to-post, 4 angles, video/picture, preview) |
| `/yatra` | Naam Yatra interactive Indian-name breakdown journey |
| `/agnipariksha`, `/submit`, `/judge`, `/letter` | Agnipariksha scoreboard, volunteer consent portal, owner judge UI, and letter check |

---

## 2b. Complete API Route Inventory (43 Routes)

| Domain | Endpoints |
| :--- | :--- |
| **Auth (Organiser)** | `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me` |
| **Auth & Cards (Participant)** | `POST /api/participant/register`, `POST /api/participant/login`, `POST /api/participant/logout`, `GET /api/participant/me`, `GET/POST /api/participant/cards` |
| **Events & Cards** | `GET/POST /api/events`, `POST /api/events/preview`, `GET /api/events/[eventId]`, `GET /api/cards`, `PATCH /api/cards/[cardId]`, `POST /api/cards/confirm` |
| **Intake & Voice** | `POST /api/voice-intake`, `POST /api/voice-correct`, `POST /api/doc-intake`, `POST /api/dictate-roster`, `POST /api/voice-clone`, `POST /api/read-back` |
| **Post Studio** | `POST /api/post/listen`, `POST /api/post/name`, `POST /api/post/voice`, `POST /api/post/write`, `POST /api/post/change` |
| **Verify & Help Desk** | `GET /api/verify/[cardId]`, `GET /api/verify/[cardId]/audio`, `GET /api/voice-agent/status`, `GET /api/voice-agent/session/[...path]` |
| **Agnipariksha** | `POST /api/agnipariksha/submit`, `POST /api/agnipariksha/run`, `POST /api/agnipariksha/read`, `POST /api/agnipariksha/judge`, `POST /api/agnipariksha/respell`, `POST /api/agnipariksha/respell/accept`, `GET /api/agnipariksha/stats`, `GET /api/agnipariksha/report`, `GET /api/agnipariksha/audio/[resultId]` |
| **Naam Yatra, MCP & Health** | `POST /api/yatra/answer`, `POST /api/yatra/stop`, `GET/POST /api/mcp`, `GET /api/health` |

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

---

## 5. Core TypeScript Contracts (`src/types/pramaan.ts`)

Every API route and client component shares strict TypeScript types from `src/types/pramaan.ts`:

| Type / Constant | Purpose |
| :--- | :--- |
| `LanguageCode` / `SUPPORTED_LANGUAGES` | Union and metadata for all 10 supported Indian languages (`code`, `englishName`, `nativeName`, `script`) |
| `resolveSarvamLanguageCode()` | Maps `od-IN` → `or-IN` for `stt` / `dictate` while keeping `od-IN` for `translate` / `tts` |
| `CardStatus` | `'pending' \| 'flagged' \| 'valid' \| 'expired' \| 'revoked'` |
| `CardDraft` / `VoiceIntakeResponse` / `VoiceCorrectResponse` | Draft fields, `draftToken`, `readBackToken`, `readBackText`, `readBackAudioBase64`, `missingFields`, `followUpQuestion` |
| `DocIntakeResponse` | Extracted fields, `prismMatch` (`yes`/`no`, `probability`, `band`), and `tokenFactoryDisagreements` |
| `PublicVerifyResponse` | Strictly sanitized public payload (`cardId`, `status`, `eventName`, `issuerName`, `issuedAt`, `languageCode`, `fullNameEn`, `fullNameNative`, `fields`, `audioUrl`) |
| `AgniparikshaStatsResponse` | Aggregate pass rates per step (`hear`, `read`, `write`, `say`) & language, `gapNumberPercent`, and consented failure/fix examples |

---

## 6. Client-Server Boundary & Runtime Rules
- **Node.js Runtime Enforcement:** Some PostgreSQL and Sarvam API routes explicitly export `export const runtime = "nodejs"` and `export const dynamic = "force-dynamic"`; many do not.
- **PostgreSQL Externalization:** `next.config.ts` keeps `pg` externalized on the server (`serverExternalPackages: ["pg"]`) so Next.js does not bundle native/Node-only sockets into edge or client chunks.
- **Zero Client Secrets:** `SARVAM_API_KEY`, `AUTH_SECRET`, `MCP_API_KEY`, `AGNIPARIKSHA_RUN_KEY`, and `VOICE_AGENT_API_KEY` are read strictly in server-side modules; only `NEXT_PUBLIC_APP_URL` is exposed to the client.
- **Static vs. Dynamic Routes:** Marketing (`/`) and `/app` prerender cleanly at build time, while `/verify/[cardId]`, `/event/[eventId]`, `/participate/[eventId]`, and `/agnipariksha/*` fetch live PostgreSQL state on demand.

---

## 7. Domain Module Responsibilities (`src/lib/`)

| Module | Key Files | Responsibility |
| :--- | :--- | :--- |
| `src/lib/sarvam/` | `client.ts`, `saaras.ts`, `document-ai.ts`, `llm.ts`, `mayura.ts`, `prism.ts`, `bulbul.ts`, `dictate.ts`, `token-factory.ts`, `voices.ts` | Unified wrapper layer for all 11 Sarvam AI products with retries, timeouts, and Odia code mapping |
| `src/lib/intake/` | `voice-pipeline.ts`, `doc-intake.ts`, `doc-fields.ts`, `confirm.ts`, `save-card.ts`, `draft-token.ts`, `guards.ts`, `content-length.ts`, `voice-http.ts` | Voice/doc extraction, field normalization, Prism & Token Factory checks, signed draft tokens, and rate limits |
| `src/lib/events/` | `limits.ts`, `links.ts`, `logo.ts`, `public-event.ts`, `site-origin.ts`, `theme.ts`, `verify-card.ts` | Event theme generation, logo validation, canonical QR link generation, and server-side verification queries |
| `src/lib/auth/` & `src/lib/participant/` | `session.ts`, `signed-token.ts`, `cards.ts`, `claim.ts`, `http.ts` | Isolated `scrypt` + HMAC-SHA256 sessions for organisers and participants, plus signed badge claim tokens |
| `src/lib/post/` | `writer.ts`, `names.ts`, `gender.ts`, `posts.ts`, `share.ts`, `http.ts` | 4-angle post writing, native-script name extraction, gender-neutral Indic phrasing, and share URLs |
| `src/lib/agnipariksha/` | `runner.ts`, `read.ts`, `judge.ts`, `match.ts`, `gap.ts`, `respell.ts`, `stats.ts`, `report.ts`, `submit.ts`, `items.ts` | 4-step evaluation pipeline, Gap Number math, `105B` respelling proposals, and Sarvam feedback export |
| `src/lib/helpdesk/` | `status.ts`, `session.ts` | Read-only card status answers and rate-limited server proxy for Sarvam Voice Agents |
| `src/lib/yatra/` | `engine.ts`, `stops.ts`, `names.ts`, `saved.ts`, `answers.ts` | Naam Yatra multi-step name-breaking simulation, pre-recorded playback, and anonymous count persistence |
| `src/lib/safety/` | `gov-id-guard.ts`, `bad-input.ts` | Anti-impersonation government ID blocker and input sanitization |
| `src/lib/mcp/` | `server.ts` | JSON-RPC 2.0 MCP server for Cowork chat approvals |

---

## 8. Automated Test Coverage (`tests/` — 58 Vitest Suites, 1,019 Tests)
All 58 test files (`1,019` tests) run deterministically without live network calls via Vitest mocks (`npm test`):
- **Core Infrastructure, Contracts & Smoke Hardening:** `health.test.ts`, `pramaan-contracts.test.ts`, `sarvam-wrappers.test.ts`, `issue-10-auth-events-cards.test.ts`, `issue-11-mcp.test.ts`, `intake-guards.test.ts`, `qa-hardening.test.ts`, `smoke-hardening.test.ts`.
- **Voice, Document & Dictate Pipelines:** `issue-12-voice-units.test.ts`, `issue-12-voice-routes.test.ts`, `issue-12-name-audio.test.ts`, `issue-13-doc-fields.test.ts`, `issue-13-doc-intake-route.test.ts`, `issue-14-wrappers.test.ts`, `issue-14-name-preservation.test.ts`, `issue-14-routes.test.ts`, `read-back-later.test.ts`, `short-forms.test.ts`.
- **UI, Organiser, Participant & Verify:** `issue-15-marketing.test.ts`, `campus-quality.test.ts`, `issue-16-events-api.test.ts`, `issue-16-organiser.test.ts`, `issue-17-confirm.test.ts`, `issue-17-participate.test.ts`, `issue-20-landing.test.ts`, `issue-21-card.test.ts`, `issue-21-verify.test.ts`, `issue-73-participant.test.ts`, `issue-75-participant.test.ts`, `connected-flow.test.ts`, `qa-organiser.test.ts`, `qa-participant.test.ts`, `qa-public-pages.test.ts`.
- **Post Studio & Voice Agents:** `issue-72-post.test.ts`, `issue-74-voice.test.ts`, `issue-74-video.test.ts`, `issue-82-motion.test.ts`, `post-preview.test.ts`, `qa-post-studio.test.ts`, `issue-19-helpdesk.test.ts`, `issue-19-goodbye.test.ts`.
- **Agnipariksha & Naam Yatra:** `issue-18-submit.test.ts`, `issue-18-submit-ui.test.ts`, `issue-18-dictation.test.ts`, `issue-22-run.test.ts`, `issue-22-read.test.ts`, `issue-22-match.test.ts`, `issue-22-answers.test.ts`, `issue-22-gap.test.ts`, `issue-22-judge-api.test.ts`, `issue-22-judge-link.test.ts`, `issue-22-respell.test.ts`, `issue-23-scoreboard.test.ts`, `scoreboard-page.test.ts`, `break-test.test.ts`, `yatra-answer.test.ts`, `yatra-saved.test.ts`, `yatra-stop.test.ts`.

---

## 9. Cowork MCP Connector Tools (`src/lib/mcp/server.ts` & `/api/mcp`)
Authenticated via `Authorization: Bearer <MCP_API_KEY>`, the JSON-RPC 2.0 MCP server exposes four organiser operations:
- `list_pending_cards`: Lists `pending` and `flagged` cards for the organiser's events, with an optional `eventId` or `status` filter.
- `approve_card`: Transitions a `pending` or `flagged` card to `valid` with `approved_at = now()`.
- `revoke_card`: Sets a card to `revoked`.
- `get_event_stats`: Returns card counts by status (`pending`, `flagged`, `valid`, `revoked`, `expired`) for an event.

---

## 10. Badge Layout Engine & Share Configuration Propagation
- **Structured Layout Persistence (`theme_config` JSONB):** `EventThemeConfig` (`src/types/pramaan.ts`) and `ThemeSchema` (`src/lib/events/theme.ts`) persist three optional extensions alongside event colors and style:
  - `layout`: Per-slot `BadgeElementLayout` (`x ∈ [-180, 180]`, `y ∈ [-240, 240]`, `text ≤ 120`, `hidden?`, max 20 slots) rendered via relative CSS `translate(x, y)` in `BadgePreview.tsx` (with `layout.name.text` strictly scoped to `!holder` preview mode).
  - `partnerLogos`: Up to 6 validated partner/sponsor logo URLs or PNG/JPEG/WebP data URIs (`MAX_PARTNER_LOGOS = 6`), with URL-preserving layout re-indexing when logos are removed in `EventStudio.tsx`.
  - `shareConfig`: Organiser-controlled `{ linkedin: boolean, x: boolean, postMessage?: string }` configured in the Create Event Share Settings Modal (`Escape`-dismissible) and propagated across **both** the approved badge share kit (`SocialShareKit.tsx`) and the standalone Post Studio (`FinishStep.tsx`).
- **Live Verification & Hardening History:** Documented across [TEST_001.md](../Vicky/TEST_001.md), [TEST_002.md](../Vicky/TEST_002.md), and [badge-preview-editor.md](../Vicky/badge-preview-editor.md).
