# PRAMAAN — System Architecture & API Contracts

> **Stack:** Next.js (App Router) + TypeScript + Tailwind CSS  
> **Database & Hosting:** Render PostgreSQL + Render Web Service  
> **Key Principle:** Every teammate builds against shared TypeScript contracts (`src/types/pramaan.ts`) and clean API boundaries so all 4 streams run in parallel with zero blocking.

---

## 1. Repository & Folder Structure

```text
PRAMAAN/
├── .github/                  # CI/CD workflows, PR checks, Security scans, Templates
├── docs/
│   ├── archive/              # Master context: PRD, ARCHITECTURE, DESIGN, CHECKLIST, RULESET_ISSUE
│   ├── Vicky/                # Vicky's issue docs (issue-<N>.md)
│   ├── Abhinav/              # Abhinav's issue docs (issue-<N>.md)
│   ├── Harshita/             # Harshita's issue docs (issue-<N>.md)
│   └── Mahak/                # Mahak's issue docs (issue-<N>.md)
├── src/
│   ├── app/
│   │   ├── page.tsx                  # Wrapper / Marketing Landing Page (Abhinav + Harshita)
│   │   ├── app/organiser/            # Organiser Dashboard & Review Queue (Harshita)
│   │   ├── event/[eventId]/          # Public Event Landing Page for social share links (Harshita)
│   │   ├── participate/[eventId]/    # No-login Participant Voice/Doc Flow (Harshita)
│   │   ├── verify/[cardId]/          # Public QR Verification + Hear Name (Harshita)
│   │   ├── agnipariksha/             # Scoreboard, Submit, Judge Pages (Mahak)
│   │   └── api/
│   │       ├── health/               # Health check for Render
│   │       ├── auth/                 # Organiser auth/session (Vicky)
│   │       ├── events/               # Event CRUD + Prompt-to-Template + Gov-ID guard (Vicky)
│   │       ├── cards/                # Card CRUD, Approve/Revoke, Verify lookup (Vicky)
│   │       ├── voice-intake/         # Saaras -> 105B -> Mayura -> Bulbul pipeline (Abhinav)
│   │       ├── voice-correct/        # Voice correction loop (Abhinav)
│   │       ├── doc-intake/           # Document AI -> Delete file -> Prism -> Token Factory (Abhinav)
│   │       ├── dictate-roster/       # Dictate bulk roster endpoint (Abhinav)
│   │       ├── voice-clone/          # Content Studio voice clone (Abhinav)
│   │       ├── agnipariksha/         # Volunteer submit, 4-step runner, judge, stats (Mahak)
│   │       ├── voice-agent/          # Voice Agent status lookup tool (Mahak)
│   │       └── mcp/                  # Cowork MCP server connector (Vicky)
│   ├── lib/
│   │   ├── db/
│   │   │   ├── pool.ts               # Render Postgres singleton pool & checkDatabaseHealth()
│   │   │   ├── schema.sql            # Idempotent 7-table PostgreSQL DDL
│   │   │   └── migrate.ts            # Migration runner (npm run db:migrate)
│   │   ├── sarvam/
│   │   │   ├── client.ts             # Shared HTTP client, timeouts, retries, SarvamApiError
│   │   │   ├── saaras.ts             # saaras:v4 STT (Odia od-IN -> or-IN)
│   │   │   ├── document-ai.ts        # /doc-ai/v1 extract
│   │   │   ├── llm.ts                # sarvam-105b (reasoning_effort="none")
│   │   │   ├── mayura.ts             # translate & transliterate
│   │   │   ├── prism.ts              # /v2/systemone + classifyPrismBand()
│   │   │   ├── bulbul.ts             # bulbul:v4-flash TTS (<= 2500 chars)
│   │   │   └── index.ts              # Unified barrel exports
│   │   └── safety/                   # Gov-ID lookalike filter & file cleanup (Issue #10)
│   ├── components/
│   │   ├── marketing/                # Landing page sections (Abhinav + Harshita)
│   │   ├── card/                     # Dual-script ID card + QR + Social share renderer (Harshita)
│   │   ├── voice/                    # Mic recorder, audio player, Voice Agent widget (Harshita / Mahak)
│   │   └── agnipariksha/             # Consent form, Judge UI, Scoreboard charts (Mahak)
│   └── types/
│       └── pramaan.ts                # Shared TypeScript interfaces & language codes (Vicky)
├── scripts/
│   └── day1-smoke.ts                 # Section 12 Day-1 Sarvam API smoke test (npm run smoke:day1)
├── tests/                            # Vitest unit test suites
├── render.yaml                       # Render Web Service + PostgreSQL blueprint
└── .env.example                      # Required env vars (no secrets committed)
```

---

## 2. Database Schema (Render PostgreSQL)

1. **`organisers`**: `id`, `email`, `name`, `password_hash`, `created_at`
2. **`events`**: `id`, `organiser_id`, `name`, `prompt`, `theme_config` (jsonb: colors, badge_style, fields), `logo_url`, `hashtag`, `social_handles`, `created_at`
3. **`cards`**: `id` (random UUID for QR), `event_id`, `status` (`pending` | `flagged` | `valid` | `expired` | `revoked`), `language_code`, `full_name_en`, `full_name_native`, `fields` (jsonb), `voice_clip_url` (nullable, consent-only), `cloned_voice_id` (nullable), `prism_confidence` (float), `flag_reasons` (jsonb), `approved_by`, `approved_at`, `created_at`
4. **`agnipariksha_volunteers`**: `id`, `display_name`, `native_language`, `consent_publish_name` (bool), `consent_publish_audio` (bool), `created_at`
5. **`agnipariksha_items`**: `id`, `volunteer_id`, `item_type` (`own_name` | `surname` | `parent_name` | `hometown` | `college` | `address`), `expected_en`, `expected_native`, `audio_url`, `doc_image_url`
6. **`agnipariksha_results`**: `id`, `item_id`, `step` (`hear` | `read` | `write` | `say`), `model_output`, `auto_passed` (bool), `owner_passed` (bool), `suggested_respelling`, `respelling_accepted` (bool), `created_at`
7. **`pronunciation_fixes`**: `id`, `original_name`, `language_code`, `accepted_respelling`, `source_result_id` (nullable FK -> `agnipariksha_results.id`), `created_at` (used by `/api/voice-intake` and `/verify/[cardId]` for Bulbul TTS)

---

## 3. Shared Language Map (10 Languages)
All Indian-language text must be sent in **native script** (never romanised).
- `hi-IN` (Hindi), `ta-IN` (Tamil), `te-IN` (Telugu), `kn-IN` (Kannada), `ml-IN` (Malayalam), `bn-IN` (Bengali), `mr-IN` (Marathi), `gu-IN` (Gujarati), `pa-IN` (Punjabi)
- **Odia quirk:** Use `od-IN` for Chat/Translate/TTS, and `or-IN` for `saaras:v4` realtime STT!

---

## 4. Non-Blocking Parallel Work Strategy
- **Mock-first contracts:** Frontend components (`Harshita`, `Abhinav`, `Mahak`) can develop against typed mock responses matching `src/types/pramaan.ts` immediately while backend routes are built in parallel.
- **No shared file contention:** Each teammate owns distinct route directories and component folders. Shared files (`src/types/pramaan.ts`, `package.json`) are updated via small, fast PRs.
