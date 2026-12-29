# PRAMAAN — Data Model & PostgreSQL Schema (`src/lib/db/schema.sql`)

> **Database Engine:** Render PostgreSQL (`pg` driver, singleton pool in `src/lib/db/pool.ts`)  
> **Migration Command:** `npm run db:migrate` (`src/lib/db/migrate.ts`, transactional & idempotent)  
> **Privacy Invariants:** Zero storage of uploaded source documents; consent-gated voice & Agnipariksha PII; non-sequential UUIDs for QR verification.

---

## 1. Entity Relationship Diagram

```text
organisers (1) ──────────< (N) events (1) ──────────< (N) cards
    │                                                      ▲
    └─────────── approved_by (nullable FK) ────────────────┘

agnipariksha_volunteers (1) ──< (N) agnipariksha_items (1) ──< (N) agnipariksha_results
                                                                          │
                                          source_result_id (nullable FK) ─┘
                                                                          ▼
                                                                 pronunciation_fixes
```

---

## 2. Complete Table Specifications

### 1. `organisers`
Stores authenticated event organisers who create badge templates and approve/revoke cards.

| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` | Organiser UUID |
| `email` | `text` | `UNIQUE NOT NULL` | Lowercased login email |
| `name` | `text` | `NOT NULL` | Display name shown as **Issuer** on `/verify/[cardId]` |
| `password_hash` | `text` | `NOT NULL` | `salt:derivedKey` (`scryptSync`, 16-byte salt, 64-byte key) |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Account creation timestamp |

### 2. `events`
Stores event templates generated from a 1-line prompt (validated by `gov-id-guard.ts`).

| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` | Used in `/participate/[eventId]` and `/event/[eventId]` |
| `organiser_id` | `uuid` | `NOT NULL REFERENCES organisers(id) ON DELETE CASCADE` | Event owner |
| `name` | `text` | `NOT NULL` | Event/College title |
| `prompt` | `text` | `NOT NULL` | Organiser's 1-line badge description |
| `theme_config` | `jsonb` | `NOT NULL DEFAULT '{}'::jsonb` | `{ primaryColor, accentColor, badgeStyle, fields[] }` |
| `logo_url` | `text` | `NULL` | Optional event logo URL |
| `hashtag` | `text` | `NULL` | Event hashtag injected into Ready-to-Post captions |
| `social_handles` | `text` | `NULL` | Organiser/event handles for social tagging |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Creation timestamp |

### 3. `cards`
Stores issued and pending participant badges. `id` is a random UUID used directly in QR verification URLs.

| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` | Random QR ID (never sequential) |
| `event_id` | `uuid` | `NOT NULL REFERENCES events(id) ON DELETE CASCADE` | Parent event |
| `status` | `text` | `NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','flagged','valid','expired','revoked'))` | Lifecycle status |
| `language_code` | `text` | `NOT NULL` | One of the 10 `LanguageCode` values |
| `full_name_en` | `text` | `NOT NULL` | Confirmed English name |
| `full_name_native` | `text` | `NOT NULL` | Confirmed native-script name |
| `fields` | `jsonb` | `NOT NULL DEFAULT '{}'::jsonb` | Structured badge fields (college, role, year, etc.) |
| `voice_clip_url` | `text` | `NULL` | Short name audio clip (stored only with consent) |
| `cloned_voice_id` | `text` | `NULL` | Content Studio voice ID (stored only with consent) |
| `prism_confidence` | `double precision` | `NULL` | Spoken-vs-document Prism probability (`0.0–1.0`) |
| `flag_reasons` | `jsonb` | `NOT NULL DEFAULT '[]'::jsonb` | Array of mismatch / Token Factory disagreement reasons |
| `approved_by` | `uuid` | `REFERENCES organisers(id) ON DELETE SET NULL` | Organiser who approved the card |
| `approved_at` | `timestamptz` | `NULL` | Issuance timestamp shown on `/verify/[cardId]` |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Creation timestamp |
| `participant_id` | `uuid` | `REFERENCES participants(id) ON DELETE SET NULL` | Account the badge is saved to. `NULL` until its holder saves it |

### 3a. `participants`
People who made a badge and want to find it again. Separate from `organisers`.

| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` | Participant UUID |
| `email` | `text` | `UNIQUE NOT NULL` | Lowercased login email |
| `name` | `text` | `NOT NULL` | Account name. The badge keeps its own name |
| `password_hash` | `text` | `NOT NULL` | Same format as `organisers` |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Account creation timestamp |

### 4. `agnipariksha_volunteers`
Stores consented volunteers participating in the Indian Name Trial.

| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` | Volunteer UUID |
| `display_name` | `text` | `NOT NULL` | Volunteer name (never published unless `consent_publish_name = true`) |
| `native_language` | `text` | `NOT NULL` | Volunteer's primary `LanguageCode` |
| `consent_publish_name` | `boolean` | `NOT NULL DEFAULT false` | Explicit permission to list failing/fixed name publicly |
| `consent_publish_audio` | `boolean` | `NOT NULL DEFAULT false` | Explicit permission to publish audio sample |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Submission timestamp |

### 5. `agnipariksha_items`
Stores ground-truth name/place items (~12 per volunteer).

| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` | Item UUID |
| `volunteer_id` | `uuid` | `NOT NULL REFERENCES agnipariksha_volunteers(id) ON DELETE CASCADE` | Parent volunteer |
| `item_type` | `text` | `NOT NULL CHECK (item_type IN ('own_name','surname','parent_name','hometown','college','address'))` | Category of name/place |
| `expected_en` | `text` | `NOT NULL` | Owner's canonical English spelling |
| `expected_native` | `text` | `NOT NULL` | Owner's canonical native-script spelling |
| `audio_url` | `text` | `NULL` | Owner's spoken recording |
| `doc_image_url` | `text` | `NULL` | Unused: the Read photo is checked and never stored |
| `audio_data` | `bytea` | `NULL` | Owner's recording, used by the Hear step |
| `audio_mime` | `text` | `NULL` | Type of `audio_data`, for example `audio/webm` |

### 6. `agnipariksha_results`
Stores per-step model outputs, automated checks, owner judgments, and 105B respelling fixes.

| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` | Result UUID |
| `item_id` | `uuid` | `NOT NULL REFERENCES agnipariksha_items(id) ON DELETE CASCADE` | Evaluated item |
| `step` | `text` | `NOT NULL CHECK (step IN ('hear','read','write','say'))` | Evaluation stage |
| `model_output` | `text` | `NOT NULL` | Transcript, extracted text, transliteration, or audio ref |
| `auto_passed` | `boolean` | `NOT NULL` | Automated exact/round-trip check result |
| `owner_passed` | `boolean` | `NULL` | Owner judgment ("That is my name") |
| `suggested_respelling` | `text` | `NULL` | 105B-proposed phonetic respelling |
| `respelling_accepted` | `boolean` | `NOT NULL DEFAULT false` | Confirmed by owner's ear |
| `round_trip_output` | `text` | `NULL` | Write only: the native output transliterated back to English |
| `audio_data` | `bytea` | `NULL` | Say only: the exact Bulbul clip the owner judges |
| `audio_mime` | `text` | `NULL` | Type of `audio_data` |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Evaluation timestamp |

### 7. `pronunciation_fixes`
Closed-loop pronunciation dictionary bridging Agnipariksha findings into PRAMAAN's live TTS read-back.

| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` | Fix UUID |
| `original_name` | `text` | `NOT NULL` | Original name that Bulbul mispronounced |
| `language_code` | `text` | `NOT NULL` | Target `LanguageCode` |
| `accepted_respelling` | `text` | `NOT NULL` | Owner-accepted phonetic spelling for Bulbul |
| `source_result_id` | `uuid` | `REFERENCES agnipariksha_results(id) ON DELETE SET NULL` | Provenance link to Agnipariksha |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Timestamp |

### 8. `yatra_answers`
Stores anonymous aggregate counts for the **Naam Yatra** (`/yatra`) interactive Indian-name journey. Names and spellings are **never** stored.

| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` | Answer row UUID |
| `spellings` | `integer` | `NOT NULL CHECK (spellings BETWEEN 1 AND 7)` | Total number of spellings seen across steps |
| `own_spellings` | `integer` | `NOT NULL CHECK (own_spellings BETWEEN 1 AND spellings)` | Spellings the user marked as their own |
| `changed_at` | `text[]` | `NOT NULL DEFAULT '{}'` | Pipeline steps where the spelling changed |
| `broke_at` | `text` | `NULL` | First step where the name broke (if any) |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Timestamp |

---

## 3. Indexes & Constraints
- `idx_cards_event_status` on `cards (event_id, status)` — Fast Review Queue filtering in `/app/organiser`.
- `idx_cards_participant` on `cards (participant_id)` — Fast lookup of badges claimed by a signed-in participant (`/app/participant`).
- `idx_events_organiser` on `events (organiser_id)` — Fast organiser event listing.
- `idx_agnipariksha_items_volunteer` on `agnipariksha_items (volunteer_id)` — Fast volunteer item lookup.
- `uq_agnipariksha_results_item_step` (unique) on `agnipariksha_results (item_id, step)` — One result per item and step; reruns cannot double count.
- `idx_pronunciation_fixes_lookup` on `pronunciation_fixes (lower(original_name), language_code)` — Sub-millisecond live TTS respelling lookup.

---

## 4. Schema Evolution & Idempotent Migrations (`src/lib/db/schema.sql`)
Because Render free-tier deployments run `npm run db:migrate && npm run start` on boot without a separate shell step, `schema.sql` is written to be **100% idempotent**:
- Uses `CREATE TABLE IF NOT EXISTS` for all 9 tables.
- Uses `ALTER TABLE ... ADD COLUMN IF NOT EXISTS` for columns added post-initial release (`agnipariksha_items.audio_data`, `audio_mime`; `agnipariksha_results.audio_data`, `audio_mime`, `round_trip_output`; `cards.participant_id`).
- Uses `DROP INDEX IF EXISTS idx_agnipariksha_results_item_step` + `CREATE UNIQUE INDEX IF NOT EXISTS uq_agnipariksha_results_item_step` to enforce step uniqueness cleanly on existing databases.

---

## 5. Client-Side Browser Storage (`localStorage` / `sessionStorage`)
To enable a zero-login mobile participant experience across pages without storing PII in URLs:
- `pramaan-me` (`src/components/app/me.ts`): Remembers the active badge ID, status, language, English/native name, and event for the persistent `MeStrip` banner across pages.
- `pramaan-badge:<eventId>` (`src/components/participate/flow.ts`): Tracks the participant's submitted `cardId` per event so refreshing `/participate/[eventId]` returns to their status page.
- `pramaan-caption:<cardId>` (`src/components/participate/flow.ts`): Temporarily holds Sarvam-generated English/native captions on the participant's device.
- `pramaan-claim:<cardId>` (`src/components/participant/claims.ts`): Tracks whether the badge has been claimed into a participant account (`claimToken`).
- IndexedDB database `agnipariksha-submit` (`src/components/agnipariksha/submit/draft-store.ts`): Preserves volunteer intake progress on the device until submitted. Only the `agnipariksha-link` key is kept in `sessionStorage`.

---

## 6. Data Retention & Privacy Lifecycle Matrix

| Artifact / Record | Where Stored | Retention Policy |
| :--- | :--- | :--- |
| **Uploaded Admission Letters / Forms** | In-memory buffer / temp file during request | **0 seconds** on PRAMAAN (deleted in `try/finally` immediately after `Document AI` returns; Sarvam retains job data 8 days) |
| **Participant Voice Recording (Intake)** | Request memory only | **0 seconds** after `Saaras v4` transcribes it |
| **Consented Voice Clone (`cloned_voice_id`)** | `cards.cloned_voice_id` + Sarvam Content Studio | Stored only when participant explicitly opts in |
| **Confirmed Badge Fields & Dual-Script Name** | `cards` table (PostgreSQL) | Persisted until event/card deletion |
| **Agnipariksha Audio (`audio_data`)** | `agnipariksha_items` / `agnipariksha_results` (`bytea`) | Publicly playable only when `consent_publish_audio = true` |
| **Naam Yatra Answers** | `yatra_answers` table (PostgreSQL) | Anonymous counts only; names/spellings never stored |

---

## 7. Query & Transaction Invariants (`src/lib/db/pool.ts`)
- **Parameterized SQL Only:** Every query in `src/` uses `$1, $2, ...` positional parameters via `dbQuery()`—never string interpolation.
- **Transactional Migrations & Batch Writes:** `migrate.ts` wraps `schema.sql` in `BEGIN`/`COMMIT` with automatic `ROLLBACK` on failure.
- **Pool Sizing & SSL:** `pool.ts` maintains a singleton `pg.Pool` (avoiding connection exhaustion during Next.js HMR) and enables TLS (`rejectUnauthorized: false`) only when `DATABASE_URL` contains `render.com` or `NODE_ENV` is `production`, and never when `PGSSLMODE=disable` is set.
- **Idempotent Card Confirm:** `confirm.ts` guarantees confirming the same `draftToken` twice inserts at most one `cards` row.
