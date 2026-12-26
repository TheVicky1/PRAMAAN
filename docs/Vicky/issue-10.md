# Issue #10: Organiser Auth, Event CRUD (Prompt-to-Template), Card Approval APIs & Safety Guardrails

- **Issue:** [#10](https://github.com/TheVicky1/PRAMAAN/issues/10)
- **PR:** [#30](https://github.com/TheVicky1/PRAMAAN/pull/30) (forensic hardening in [#35](https://github.com/TheVicky1/PRAMAAN/pull/35))
- **Assignee:** Vicky Patel (`@TheVicky1`)
- **Labels:** `priority:P0`, `area:backend`, `owner:Vicky`
- **Status:** Completed & Merged (`main`)

---

## 1. Objective & Context
PRAMAAN enforces a strict trust boundary: **participants never log in**, while **organisers must authenticate** to create event templates, review flagged mismatches, and approve or revoke cards. Additionally, every event prompt must pass anti-impersonation checks (blocking government ID lookalikes), and public QR verification (`/api/verify/[cardId]`) must be server-authoritative without exposing private fields.

---

## 2. Files Created & Modified

| File | Purpose |
| :--- | :--- |
| `src/lib/safety/gov-id-guard.ts` | `assertNotGovIdLookalike()`, `GovIdBlockedError`, and strict `isValidUuid()` validator |
| `src/lib/auth/session.ts` | Password hashing (`scryptSync` + `timingSafeEqual`), HMAC-SHA256 session tokens, and cookie helpers |
| `src/app/api/auth/register/route.ts` | `POST /api/auth/register` — validates input, checks duplicate email (`409`), hashes password, sets session cookie (`201`) |
| `src/app/api/auth/login/route.ts` | `POST /api/auth/login` — verifies password hash, issues signed `HttpOnly` session cookie (`200`) |
| `src/app/api/auth/logout/route.ts` | `POST /api/auth/logout` — clears `pramaan_session` cookie (`200`) |
| `src/app/api/auth/me/route.ts` | `GET /api/auth/me` — returns authenticated organiser profile or `401` |
| `src/app/api/events/route.ts` | `GET /api/events` (organiser's events) & `POST /api/events` (gov-ID guard + `105B` prompt-to-template) |
| `src/app/api/events/[eventId]/route.ts` | `GET /api/events/[eventId]` — public event metadata lookup for `/participate/[eventId]` and `/event/[eventId]` |
| `src/app/api/cards/route.ts` | `GET /api/cards` — authenticated card listing with optional `?eventId=` and `?status=` filters |
| `src/app/api/cards/[cardId]/route.ts` | `PATCH /api/cards/[cardId]` — organiser-owned card `approve` / `revoke` / `flag` workflow |
| `src/app/api/verify/[cardId]/route.ts` | `GET /api/verify/[cardId]` — public server-side QR verification returning `PublicVerifyResponse` |
| `tests/issue-10-auth-events-cards.test.ts` | 11 unit tests covering gov-ID blocking, password/HMAC auth, ownership checks, malformed JSON/status validation, and verification privacy |
| `docs/archive/CHECKLIST.md` | Checked off Issue #10 Phase 3 milestone |

---

## 3. Security & API Contract Details

### A. Anti-Impersonation Guard (`src/lib/safety/gov-id-guard.ts`)
- Scans both **word-normalized** text and **alphanumeric-compact** text (catching punctuation bypasses like `a.a.d.h.a.a.r` or `govt-id`).
- Blocks: `Aadhaar` / `Aadhar`, `UIDAI`, `PAN Card`, `Permanent Account Number`, `Passport`, `Voter ID`, `EPIC Card`, `Driving Licence` / `License`, `Ration Card`, and `Government / National / State ID`.
- Returns `400 { error, code: "GOV_ID_BLOCKED" }` on violation.

### B. Zero-Dependency Auth & Session (`src/lib/auth/session.ts`)
- Passwords hashed with 16-byte random salt + `scryptSync(..., 64)` and verified via `timingSafeEqual`.
- Sessions signed with HMAC-SHA256 (`AUTH_SECRET`), stored in `HttpOnly`, `SameSite=Lax`, `Secure` (production) cookie `pramaan_session` (7-day TTL).
- Production guard throws if `AUTH_SECRET` is missing when `NODE_ENV === "production"`.

### C. Event Prompt-to-Template (`POST /api/events`)
- Validates input via `zod` (`name`, `prompt`, optional `logoUrl`, `hashtag`, `socialHandles`).
- Runs `assertNotGovIdLookalike(name, prompt)`.
- Calls Sarvam `105B` (`chatComplete`) to generate `{ primaryColor, accentColor, badgeStyle, fields }`, validating hex colors and badge style before persisting to PostgreSQL.

### D. Card Ownership & Public Verification
- `PATCH /api/cards/[cardId]` verifies `events.organiser_id = session.organiserId` before mutating `status` (`valid`, `revoked`, `flagged`), recording `approved_by` and `approved_at` on approval.
- `GET /api/verify/[cardId]` joins `cards`, `events`, and `organisers` and returns strictly `PublicVerifyResponse` (`cardId`, `status`, `eventName`, `issuerName`, `issuedAt`, `languageCode`, `fullNameEn`, `fullNameNative`, `fields`, `audioUrl`)—never exposing `organisers.email`, `password_hash`, `prism_confidence`, or `flag_reasons`.

---

## 4. Fallbacks, Forensic Fixes & Edge Cases Handled
1. **Punctuation Bypass Caught by Unit Tests:** Initial word-boundary regex missed `"a.a.d.h.a.a.r"`. Added `COMPACT_BLOCKED` regex pass over stripped alphanumeric text, verified by tests.
2. **Next.js 15 Route Export Constraint:** Removed `export` from helper `generateThemeFromPrompt` in `src/app/api/events/route.ts` after `next build` flagged non-HTTP exports in `route.ts`.
3. **105B Theme Generation Fallback:** If `SARVAM_API_KEY` is unconfigured or `105B` returns invalid JSON/hex colors, falls back cleanly to `DEFAULT_THEME` (`#1d4ed8` / `#f59e0b` / `modern`).
4. **UUID Validation:** All `[eventId]` and `[cardId]` endpoints validate UUID format via `isValidUuid()` and return `400` before querying PostgreSQL.
5. **Malformed JSON & Filter Validation (PR #35):** `/api/auth/register`, `/api/auth/login`, `/api/events`, and `/api/cards/[cardId]` return `400 Invalid JSON body` on malformed JSON, and `GET /api/cards` validates `?status=` against the 5 allowed `CardStatus` values (`400` on invalid).

---

## 5. Downstream Usage Notes for Teammates
- **Harshita (`#16`, `#21`):**
  - Organiser Dashboard (`/app/organiser`) can immediately integrate `/api/auth/{register,login,logout,me}`, `/api/events`, `/api/cards`, and `/api/cards/[cardId]`.
  - Public QR Verification (`/verify/[cardId]`) can fetch `GET /api/verify/[cardId]` directly.
- **Abhinav (`#12`, `#13`):** Insert newly created participant cards into `cards` linked to `event_id` so they appear automatically in `GET /api/cards`.

---

## 6. Verification & Proof
- `npm run lint` — passed (0 errors)
- `npm run typecheck` — passed (0 errors)
- `npm test` — 5 test files, 31 tests passed (`tests/issue-10-auth-events-cards.test.ts`: 11/11 passed)
- `npm run build` — production Next.js build succeeded across all 10 routes
- GitHub Actions (`Node.js CI`, `CI Gate`, `Repo & Workflow Hygiene`, `Secret Scan (TruffleHog)`, `CodeQL (Actions)`, `Conventional PR Title`, `PR Size & Hygiene`) — all passed
