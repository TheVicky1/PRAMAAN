<div id="top"></div>

<div align="center">

<img src="./public/brand/pramaan-logo.png" alt="PRAMAAN Logo" width="340" />

**ID cards and badges you create by talking — that get Indian names right.**  
*Speak in your own language. Get a dual-script card, QR verification, and spoken name playback.*

<br />

[![CI](https://github.com/TheVicky1/PRAMAAN/actions/workflows/ci.yml/badge.svg)](https://github.com/TheVicky1/PRAMAAN/actions/workflows/ci.yml)
[![Security](https://github.com/TheVicky1/PRAMAAN/actions/workflows/security.yml/badge.svg)](https://github.com/TheVicky1/PRAMAAN/actions/workflows/security.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-d4af37.svg?style=for-the-badge)](LICENSE)
[![Open Issues](https://img.shields.io/github/issues/TheVicky1/PRAMAAN?style=for-the-badge&color=7057ff)](https://github.com/TheVicky1/PRAMAAN/issues)
[![Next.js](https://img.shields.io/badge/Next.js-App_Router-050505.svg?style=for-the-badge&logo=next.js&logoColor=white)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-050505.svg?style=for-the-badge&logo=typescript&logoColor=3178C6)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-050505.svg?style=for-the-badge&logo=tailwindcss&logoColor=38BDF8)](https://tailwindcss.com/)
[![PostgreSQL](https://img.shields.io/badge/Render-PostgreSQL-050505.svg?style=for-the-badge&logo=postgresql&logoColor=46E3B7)](https://render.com/)
[![Sarvam AI](https://img.shields.io/badge/Powered_by-Sarvam_AI_(11_Products)-d4af37.svg?style=for-the-badge)](https://www.sarvam.ai/)

<br />

> **Sarvam AI Year-End Hackathon (Dec 26 – Dec 29, 2026)** · **Open Initiative** + **Beta Testers (Agnipariksha)**  
> **Live:** [getpramaan.onrender.com](https://getpramaan.onrender.com) · **Demo Video:** *Scheduled Dec 29*

<br />

[About](#about) · [Quick Start](#quick-start) · [Core Systems](#core-systems) · [Sarvam Engine](#sarvam-ai-engine-11-products) · [Agnipariksha](#agnipariksha--the-indian-name-trial) · [Architecture](#architecture) · [Project Structure](#project-structure) · [Documentation](#documentation) · [Team](#team--issue-ownership)

</div>

---

<div align="center">
  <h2>About</h2>
</div>

Every college event, hackathon, and NGO spends hours collecting forms, cleaning spreadsheets, and manually laying out ID cards—only for **Indian names to still come out misspelled**, printed solely in English, and impossible to verify at the gate.

**PRAMAAN** solves this with two interlocking systems powered by **Sarvam AI**:

1. **PRAMAAN (The Platform):** An organiser describes a card in one line, shares a link, and participants create their badge in under 2 minutes by **talking for 20 seconds in their own Indian language** (or uploading an admission letter). The app structures the fields, transliterates the name into the holder's native script, reads it back aloud for voice correction, generates a **dual-script ID card + server-verified QR code**, and prepares a **privacy-safe ready-to-post social kit**.
2. **Agnipariksha (The Indian Name Trial):** A public, consent-first benchmark testing how often Sarvam's models get real Indian names right across **Hear** (`Saaras`), **Read** (`Document AI`), **Write** (`Mayura`), and **Say** (`Bulbul`), judged directly by the name's owner—producing a public scoreboard and pronunciation fix list that feeds directly back into PRAMAAN.

### Foundational Principles

1. **Voice-First, Zero-Typing Intake:** Participants speak in any of **10 Indian languages** without logging in.
2. **Owner-Verified Names:** Only the name's owner knows if it looks and sounds right—every card is read back aloud before confirmation.
3. **Zero Document Retention:** Uploaded letters/forms are deleted immediately after `Document AI` extraction; only confirmed structured fields are persisted.
4. **Server-Authoritative Verification:** QR codes encode only a random UUID; `/verify/[cardId]` checks live status (`VALID` / `REVOKED` / `EXPIRED`), issuer, and speaks the name aloud.
5. **Anti-Impersonation Guardrails:** Organiser prompts requesting government ID lookalikes (Aadhaar, PAN, Passport, Voter ID, Driving Licence) are blocked at creation time.

---

<div align="center">
  <h2>Quick Start</h2>
</div>

### Prerequisites

- **Node.js**: `v20.x` or `v22.x` (LTS)
- **Package Manager**: `npm` (v10+)
- **Database**: Render PostgreSQL (or local PostgreSQL)
- **API Keys**: Sarvam AI API key (`SARVAM_API_KEY`)

### Local Setup

```bash
# 1. Clone the repository
git clone https://github.com/TheVicky1/PRAMAAN.git
cd PRAMAAN

# 2. Install dependencies
npm ci

# 3. Configure local environment variables (never commit .env.local)
cp .env.example .env.local

# 4. Apply PostgreSQL schema (when DATABASE_URL is configured)
npm run db:migrate

# 5. Run Day-1 Sarvam API smoke test (when SARVAM_API_KEY is configured)
npm run smoke:day1

# 6. Start the local development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) to view the marketing wrapper page and enter PRAMAAN.

### Validation & Quality Gates

All Pull Requests to `main` are gated by GitHub Actions (`CI Gate`, `Secret Scan (TruffleHog)`, `CodeQL (Actions)`, `Conventional PR Title`, `PR Size & Hygiene`). Run checks locally before pushing:

```bash
npm run lint
npm run typecheck
npm test
npm run build
npm run verify:prod
```

To test Sarvam's models on hard names and ID card text, run `npm run break:test`. The results are in [Where Sarvam's models break](docs/Mahak/break-test/README.md).

> See [DEPLOYMENT.md](docs/archive/DEPLOYMENT.md) for Render Web Service & PostgreSQL configuration and [RULESET_ISSUE.md](docs/archive/RULESET_ISSUE.md) for branch/PR rules.

### End-to-End User Journeys

1. **Organiser (`/app/organiser`):** Sign in → describe a badge in one line (*"blue mentor badge with name, college, role"*) → `105B` generates theme & fields (`gov-id-guard.ts` blocks government IDs) → share `/participate/[eventId]` → review `flagged` / `pending` cards or approve via Cowork `/api/mcp`.
2. **Participant (`/participate/[eventId]`):** Pick 1 of 10 languages → speak for 20s (`Saaras v4` → `105B` → `Mayura` → `Bulbul`) or upload a letter (`Document AI` + `Prism` + `Token Factory`) → speak any correction → tap **Looks Good** (`POST /api/cards/confirm`) → optionally save badge to `/app/participant`.
3. **Post Studio (`/post`):** Talk for 20s about the event → answer one follow-up question → pick from 4 angles (`story`, `proud`, `funny`, `thanks`) in English or native script (Hindi also offers codemix) → add photo or render an on-device video → inspect uncut post in `PostPreview` → share to LinkedIn, X, WhatsApp, or Instagram.
4. **Verifier (`/verify/[cardId]`):** Scan QR → server-authoritative `VALID` / `REVOKED` / `EXPIRED` status + issuer metadata → tap **"Hear this name"** (Bulbul with `pronunciation_fixes`) → ask the `HelpDesk` widget about approval or pickup.
5. **Agnipariksha & Naam Yatra (`/agnipariksha`, `/yatra`):** Volunteers submit consented items (`/agnipariksha/submit`) → batch runner scores `Hear`, `Read`, `Write`, `Say` → owners judge by ear (`/agnipariksha/judge`) → Gap Number & accepted `105B` respellings feed `/agnipariksha` scoreboard and `pronunciation_fixes`.

---

<div align="center">
  <h2>Core Systems</h2>
</div>

| System | Route(s) | Capabilities |
| :--- | :--- | :--- |
| **Wrapper & Marketing Site** | `/` | 3D engraved campus Hero, 10-language dual-script showcase, share preview, safety guarantees, FAQ, and **"Enter PRAMAAN"** CTA. |
| **Platform App Shell** | `/app` | Shared frame and navigation linking Organiser Studio, Participant Flow, Post Studio, and Agnipariksha. |
| **Organiser Studio & Queue** | `/app/organiser`, `/app/organiser/events/new`, `/app/organiser/events/[eventId]` | Auth-protected event creation from a 1-line prompt + logo (with gov-ID blocker), shareable link, and flagged-card Review Queue. Dictate bulk roster is API only (`/api/dictate-roster`), no screen yet. |
| **Participant Accounts** | `/app/participant`, `/app/participant/post/[cardId]` | Optional participant sign-in to claim/save badges made on a phone and open the badge-linked Post Studio. |
| **Public Event Page** | `/event/[eventId]` | Public event landing page used as the destination for social share links (keeps verification links private). |
| **Participant Voice/Doc Flow** | `/participate/[eventId]`, `/participate/demo` | No-login mobile flow: 10-language selector, 20s voice intake or letter upload, Bulbul read-back, voice correction loop, and `draftToken` confirmation. Once approved, the badge downloads as PDF or PNG (`CardDownloads`, also on `/app/participant`) and links straight into the badge-linked Post Studio. |
| **Post Studio** | `/post` | Voice-to-post generator: talk for 20 seconds, answer one follow-up, choose from 4 angles (`story`, `proud`, `funny`, `thanks`), edit design/photo/video, and preview (`PostPreview`). |
| **QR Verification Page** | `/verify/[cardId]` | Server-checked `VALID` / `REVOKED` / `EXPIRED` badge, issuer metadata, and **"Hear this name"** audio playback (`/api/verify/[cardId]/audio`). |
| **Naam Yatra** | `/yatra` | Interactive journey showing where Indian names break across 6 stops in 6 languages, with pre-recorded saved journeys and anonymous aggregate stats. |
| **Agnipariksha Name Trial** | `/agnipariksha`, `/agnipariksha/submit`, `/agnipariksha/judge`, `/agnipariksha/letter` | Consent-first collection, 4-step batch runner (`Hear`, `Read`, `Write`, `Say`), owner listening judgment, Gap Number, `105B` respelling fixes, public scoreboard, and Sarvam feedback report export. |
| **Voice Agent Help Desk** | `HelpDesk` + `/api/voice-agent/*` | Read-only card status & pickup help desk on `/participate/[eventId]` and `/verify/[cardId]`, with optional live Sarvam Voice Agent call proxy. |
| **Cowork MCP Connector** | `/api/mcp` | JSON-RPC 2.0 MCP server allowing organisers to list and approve pending cards directly from Cowork chat. |

---

<div align="center">
  <h2>Sarvam AI Engine (11 Products)</h2>
</div>

**Removal Test:** Take Sarvam out of PRAMAAN and the app cannot hear, read, structure, transliterate, cross-check, or speak—only a static card layout and QR code remain.

### Core 6 (Built First)

| Product | Model / Endpoint | Role in PRAMAAN | Role in Agnipariksha |
| :--- | :--- | :--- | :--- |
| **Saaras** | `saaras:v4` (codemix STT) | Transcribes 20s speech & voice corrections | **Hear** test |
| **Document AI** | `/doc-ai/v1` extract | Extracts fields from letters/forms (deleted immediately after) | **Read** test |
| **Sarvam 105B** | `/v2/chat/completions` (`reasoning_effort="none"`) | Speech → JSON, prompt → theme, ready-post caption | Proposes phonetic respellings |
| **Mayura / Translate** | `translate` & `transliterate` | Dual-script name & UI/caption translation | **Write** test (round-trip) |
| **Sarvam Prism** | `/v2/systemone` | Spoken vs. document match + confidence band flagging | Judges spelling variants |
| **Bulbul** | `bulbul:v4-flash` (TTS, ≤2,500 chars) | Voice read-back & QR "Hear this name" | **Say** test |

### Add-On 5 (Implemented in `src/lib/sarvam/` & API Routes)

| Product | Endpoint / Integration | Feature |
| :--- | :--- | :--- |
| **Content Studio** | `/voices/create`, `/voices/clone` (`src/lib/sarvam/voices.ts`, `/api/voice-clone`) | Consented voice sample from a signed-in participant who owns the card → voice id stored on the card. API only, no screen yet; the verification page speaks the name with Bulbul |
| **Token Factory** | Open model via `/v2/chat/completions` (`src/lib/sarvam/token-factory.ts`, `/api/doc-intake`) | Independent second opinion; disagreements with 105B flag card for review |
| **Dictate** | `/v2/dictate` (`src/lib/sarvam/dictate.ts`, `/api/dictate-roster`) | Organiser speaks a full roster in one go ("add 12 mentors: ..."). API only, no screen yet |
| **Voice Agents** | Web SDK (`src/vendor/sarvam-voice-agents.js`) + `/api/voice-agent/status` & `/session/[...path]` | Event help-desk widget answering card approval & badge pickup questions |
| **Cowork** | `/api/mcp` (`src/lib/mcp/server.ts`) | Organiser approves pending cards directly from Cowork chat |

---

<div align="center">
  <h2>Agnipariksha & 10-Language Support</h2>
</div>

Agnipariksha evaluates ~25 consented volunteers (~300 items across 5+ languages) through **Hear**, **Read**, **Write**, and **Say**, measuring both automated round-trip accuracy and the **Gap Number** (% of owner-rejected pronunciations that naive automated checks passed). Accepted respellings are stored in `pronunciation_fixes` to improve PRAMAAN's live read-back.

### 10-Language Checklist

> Indian-language text is always sent in **native script** (never romanised). Odia uses `od-IN` for Translate/TTS and `or-IN` for `saaras:v4` realtime STT.

- [x] Hindi (`hi-IN`)
- [x] Tamil (`ta-IN`)
- [ ] Telugu (`te-IN`): the flow works, but the name came out as one word (లక్ష్మీరెడ్డి for లక్ష్మి రెడ్డి)
- [x] Kannada (`kn-IN`)
- [ ] Malayalam (`ml-IN`): the flow works, but the name came out wrong (അണു നായർ for അനൂപ് നായർ)
- [x] Bengali (`bn-IN`)
- [x] Marathi (`mr-IN`)
- [x] Gujarati (`gu-IN`)
- [x] Punjabi (`pa-IN`)
- [x] Odia (`od-IN` / `or-IN`)

Checked on 29 Dec 2026 with one synthetic speech clip for each language, on a local build with real Sarvam calls. Details: [docs/Mahak/issue-19.md](docs/Mahak/issue-19.md).

---

<div align="center">
  <h2>Architecture</h2>
</div>

```text
+-----------------------------------------------------------------------+
|                Client Layer (Next.js App Router / React)              |
|  - Wrapper Site (/)         - Organiser Studio (/app/organiser)       |
|  - Participant Flow         - QR Verify (/verify/[cardId])            |
|  - Agnipariksha UI          - Dual-Script Card & Social Share Kit     |
+-----------------------------------------------------------------------+
                                   │
                    Next.js API Routes & Auth Guard
                                   │
+-----------------------------------------------------------------------+
|               Domain & Sarvam AI Layer (src/lib/)                     |
|  - Sarvam Core 6 + Add-on 5 Wrappers (lib/sarvam/)                    |
|  - Gov-ID Lookalike Guard & Temp File Cleanup (lib/safety/)           |
|  - Prism + Token Factory Consensus & Rate Limiter                     |
+-----------------------------------------------------------------------+
                                   │
                        PostgreSQL Client (pg)
                                   │
+-----------------------------------------------------------------------+
|                Database Layer (Render PostgreSQL)                     |
|  - organisers, events, cards, pronunciation_fixes                     |
|  - agnipariksha_volunteers, agnipariksha_items, agnipariksha_results  |
+-----------------------------------------------------------------------+
```

> For deep technical specifications, see [ARCHITECTURE.md](docs/archive/ARCHITECTURE.md), [SYSTEM_DESIGN.md](docs/archive/SYSTEM_DESIGN.md), and [DATA_MODEL.md](docs/archive/DATA_MODEL.md).

---

<div align="center">
  <h2>Project Structure</h2>
</div>

```text
PRAMAAN/
├── .github/                      # CI/CD workflows, PR checks, Security scans, Templates
├── docs/
│   ├── archive/                  # Master specs (PRD, ARCHITECTURE, SYSTEM_DESIGN, DATA_MODEL, etc.)
│   ├── Vicky/                    # Vicky's per-issue logs (issue-8..11, issue-73)
│   ├── Abhinav/                  # Abhinav's per-issue logs (issue-12..14, issue-20, issue-74, issue-82)
│   ├── Harshita/                 # Harshita's per-issue logs (issue-15..18, issue-21, issue-75)
│   └── Mahak/                    # Mahak's per-issue logs (issue-19, issue-22, issue-23, issue-57, issue-72, connected-flow)
├── public/
│   ├── art/                      # Engraved 3D campus meshes & still artwork
│   └── brand/                    # PRAMAAN logo assets (pramaan-logo.png)
├── src/
│   ├── app/
│   │   ├── page.tsx              # Marketing landing page (3D campus Hero, Showcase, Share, Safety, FAQ)
│   │   ├── app/                  # Platform App Shell, Organiser Studio, Participant My Badges
│   │   ├── event/[eventId]/      # Public Event landing page for social shares
│   │   ├── participate/          # Zero-login participant voice/doc intake (/demo & /[eventId])
│   │   ├── verify/[cardId]/      # Public QR verification page
│   │   ├── post/                 # Standalone Post Studio (voice-to-post, video/picture, preview)
│   │   ├── yatra/                # Naam Yatra interactive Indian-name breakdown journey
│   │   ├── agnipariksha/         # Scoreboard, Volunteer Submit, Owner Judge, Letter Check
│   │   └── api/                  # 43 Next.js App Router API endpoints:
│   │       ├── auth/             # Organiser auth (register, login, logout, me)
│   │       ├── participant/      # Participant auth & saved cards
│   │       ├── events/           # Event CRUD, prompt-to-template, preview
│   │       ├── cards/            # Card listing, approve/revoke/flag, draft confirm
│   │       ├── voice-intake/     # Saaras -> 105B -> Mayura -> Bulbul intake
│   │       ├── voice-correct/    # Voice correction loop
│   │       ├── doc-intake/       # Document AI -> Delete -> Prism -> Token Factory
│   │       ├── dictate-roster/   # Dictate bulk roster extraction
│   │       ├── voice-clone/      # Content Studio consented voice cloning
│   │       ├── read-back/        # Signed TTS read-back audio synthesis
│   │       ├── post/             # Post Studio endpoints (listen, name, voice, write, change)
│   │       ├── verify/[cardId]/  # Public server-side QR verification & audio playback
│   │       ├── voice-agent/      # Voice Agent status & session proxy
│   │       ├── agnipariksha/     # submit, run, read, judge, respell, accept, stats, report, audio
│   │       ├── yatra/            # Naam Yatra answer & stop endpoints
│   │       ├── mcp/              # Cowork MCP JSON-RPC 2.0 server
│   │       └── health/           # Render health check endpoint (GET /api/health)
│   ├── components/               # Modular UI components (agnipariksha, app, card, helpdesk, marketing, organiser, participant, participate, post, yatra)
│   ├── lib/                      # Domain, DB, safety & AI services (agnipariksha, auth, db, events, helpdesk, intake, mcp, participant, post, roster, safety, sarvam, voice, yatra)
│   ├── vendor/                   # Vendored Sarvam Voice Agents browser SDK
│   └── types/
│       └── pramaan.ts            # Shared TypeScript contracts & 10-language map
├── scripts/                      # CLI scripts (day1-smoke, agnipariksha-run, break-test, yatra-record, verify-prod)
├── tests/                        # 57 Vitest unit & integration test suites
├── next.config.ts                # Next.js config (pg externalized, image qualities, tracing root)
├── vitest.config.ts              # Vitest test configuration
├── render.yaml                   # Render Web Service & PostgreSQL blueprint
└── .env.example                  # Documented environment variables (no secrets)
```

### CLI Scripts & Tooling

| Command | Script / Purpose |
| :--- | :--- |
| `npm run dev` | Start Next.js development server |
| `npm run build` | Production Next.js build & route type verification |
| `npm run lint` / `typecheck` / `test` | Run ESLint, `tsc --noEmit`, and all 57 Vitest suites |
| `npm run db:migrate` | Apply `src/lib/db/schema.sql` idempotently to PostgreSQL |
| `npm run smoke:day1` | Verify live `SARVAM_API_KEY` against 105B, Mayura, Prism, Bulbul |
| `npm run agnipariksha:run` | Run Agnipariksha `Hear`, `Write`, `Say` batches within Sarvam rate limits |
| `npm run break:test` | Run `scripts/break-test.ts` against `scripts/break-cases.json` |
| `npm run yatra:record` | Pre-record Naam Yatra audio journeys |
| `npm run verify:prod` | Probe live Render `/api/health` and `/api/mcp` endpoints |

---

<div align="center">
  <h2>Technology Stack</h2>
</div>

- **Framework:** [Next.js](https://nextjs.org/) (App Router) & [React](https://react.dev/)
- **Language:** [TypeScript](https://www.typescriptlang.org/) (Strict Mode)
- **Styling:** [Tailwind CSS](https://tailwindcss.com/)
- **Database & Hosting:** [Render PostgreSQL](https://render.com/) & Render Web Service
- **AI Engine:** [Sarvam AI](https://www.sarvam.ai/) (Saaras, Document AI, Sarvam 105B, Mayura, Prism, Bulbul, Content Studio, Token Factory, Dictate, Voice Agents, Cowork)
- **CI/CD & Security:** GitHub Actions (`CI Gate`, `actionlint`, `TruffleHog`, `CodeQL`, `Conventional PR Title`)

---

<div align="center">
  <h2>Documentation</h2>
</div>

All canonical specifications, architecture diagrams, checklists, and contributor rules live in `docs/archive/`:

| Document | Purpose |
| :--- | :--- |
| 📋 [**Product Requirements (PRD)**](docs/archive/PRD.md) | Problem statement, PRAMAAN + Agnipariksha specs, 11 Sarvam products, judging alignment |
| 🏗️ [**System Architecture**](docs/archive/ARCHITECTURE.md) | Repo layout, database tables, 10-language map, non-blocking parallel contracts |
| 🔄 [**System Design & Flows**](docs/archive/SYSTEM_DESIGN.md) | Sequence flows for Voice Intake, Document + Prism + Token Factory, Agnipariksha, and fallbacks |
| 🗄️ [**Data Model Specification**](docs/archive/DATA_MODEL.md) | Full PostgreSQL schema, foreign keys, constraints, and `pronunciation_fixes` |
| 🤖 [**Sarvam AI Integration**](docs/archive/SARVAM_INTEGRATION.md) | Endpoint details, latency & character limits, Odia `or-IN`/`od-IN` quirk, Removal Test |
| 🎨 [**Design & UX Spec**](docs/archive/DESIGN.md) | Marketing wrapper page (`/`), dual-script card layout, QR verify page, scoreboard UI |
| 🔒 [**Security & Privacy**](docs/archive/SECURITY_PRIVACY.md) | Gov-ID lookalike blocker, zero document retention, server-side QR, consent & rate limits |
| 🚀 [**Deployment Runbook**](docs/archive/DEPLOYMENT.md) | Render Web Service + Postgres setup, env vars, and Dec 29 pre-submission checks |
| ✅ [**Master Checklist**](docs/archive/CHECKLIST.md) | End-to-end phase checklist from Dec 26 to Dec 29 submission |
| 🌿 [**Ruleset & Issue Workflow (`RULESET_ISSUE.md`)**](docs/archive/RULESET_ISSUE.md) | Branch protection, Conventional Commits, CI gates, and mandatory `docs/<Name>/issue-<N>.md` logs |

---

<div align="center">
  <h2>Team & Issue Ownership</h2>
</div>

| Member | GitHub | Focus Area | Assigned / Delivered Issues |
| :--- | :--- | :--- | :--- |
| **Vicky Patel** | [`@TheVicky1`](https://github.com/TheVicky1) | Backend, Render Postgres & Infra, Auth, Sarvam Core SDK, Cowork MCP, Participant Accounts | `#8`, `#9`, `#10`, `#11`, `#73` |
| **Abhinav Singh** | [`@OfficialAbhinavSingh`](https://github.com/OfficialAbhinavSingh) | Tough Backend Pipelines (Voice/Doc/Prism/Token Factory/Clone) & Post Studio | `#12`, `#13`, `#14`, `#20`, `#74`, `#82` |
| **Harshita Gupta** | [`@CodedStars-hub`](https://github.com/CodedStars-hub) | 3D Campus Marketing UI, Organiser/Participant/Verify UI, Dual-Script Card & Agnipariksha Submit | `#15`, `#16`, `#17`, `#18`, `#21`, `#75` |
| **Mahak Agarwal** | [`@mahakagarwal7`](https://github.com/mahakagarwal7) | Agnipariksha Runner/Judge/Scoreboard, Voice Agents Help Desk, Naam Yatra, Post Studio Integration & 10-Language QA | `#19`, `#22`, `#23`, `#57`, `#72` |

> **Contributing:** Every teammate follows **[RULESET_ISSUE.md](docs/archive/RULESET_ISSUE.md)**—branch from `main`, use Conventional Commit PR titles, keep CI green, and log each completed issue in `docs/<Name>/issue-<N>.md`.

---

<div align="center">
  <h2>Security & License</h2>
</div>

- **Security Policy:** See [SECURITY.md](SECURITY.md) for responsible disclosure and [SECURITY_PRIVACY.md](docs/archive/SECURITY_PRIVACY.md) for architecture controls.
- **License:** PRAMAAN is open-source software licensed under the [MIT License](LICENSE).

---

<div align="center">

**Speak your name. Own your script. Verify anywhere.**

[⬆ Back to top](#top)

</div>
