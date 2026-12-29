# PRAMAAN — Security, Safety & Privacy Specification

> **Core Principle:** An AI ID card generator handles personal data and can be abused to forge official documents. Safety, privacy, and credit-abuse guardrails are enforced at the API & database layer—not as UI afterthoughts.

---

## 1. Anti-Impersonation Guardrails (`src/lib/safety/gov-id-guard.ts`)
- **Threat:** Malicious or careless organisers prompting *"Create an Aadhaar card"* or *"Indian Passport template"*.
- **Control:** `assertNotGovIdLookalike()` runs on both `name` and `prompt` inside `POST /api/events` before calling `105B` or writing to PostgreSQL.
- **Bypass Resistance:** Scans both word-normalized text and compact alphanumeric text (`a.a.d.h.a.a.r` → `aadhaar`), blocking Aadhaar, UIDAI, PAN, Passport, Voter ID, EPIC, Driving Licence, Ration Card, and Government/National/State ID with `400 GOV_ID_BLOCKED`.

## 2. Organiser Authentication & Authorization (`src/lib/auth/session.ts`)
- **Password Storage:** 16-byte random salt + `crypto.scryptSync(..., 64)` verified via constant-time `crypto.timingSafeEqual()`.
- **Session Tokens:** HMAC-SHA256 signed `HttpOnly`, `SameSite=Lax`, `Secure` (production) cookies (`pramaan_session`, 7-day TTL). `AUTH_SECRET` is required in production.
- **Ownership Enforcement:** `GET /api/cards` and `PATCH /api/cards/[cardId]` verify `events.organiser_id = session.organiserId` in SQL so an organiser can never approve or revoke another organiser's cards.

## 3. Zero Document Retention
- **Threat:** Storing uploaded admission letters, certificates, or identity forms creates unnecessary PII liability.
- **Control:** `POST /api/doc-intake` processes uploaded files in memory or temporary storage and deletes any temporary file in a `try/finally` block immediately after `Document AI` extraction completes or fails. Only confirmed structured card fields are persisted.

## 4. Server-Authoritative QR Verification (`/api/verify/[cardId]`)
- **Threat:** Static QR codes containing raw JSON PII cannot be revoked and leak personal data if photographed.
- **Control:**
  - QR codes encode **only** `https://<domain>/verify/<random-uuid>`.
  - `isValidUuid()` validates format before hitting PostgreSQL.
  - `GET /api/verify/[cardId]` returns strictly `PublicVerifyResponse` (`cardId`, `status`, `eventName`, `issuerName`, `issuedAt`, `languageCode`, `fullNameEn`, `fullNameNative`, `fields`, `audioUrl`)—never `organisers.email`, `password_hash`, `prismConfidence`, or `flagReasons`.

## 5. Privacy-Safe Social Sharing
- `SocialShareKit.tsx` generates a share image that **omits the card ID number and QR code**.
- Social share links route to the public event page (`/event/[eventId]`), never to the holder's `/verify/[cardId]` URL.

## 6. Consent-Gated Voice & Agnipariksha Data
- Participant voice clips and `Content Studio` voice clones are stored only with explicit opt-in.
- Agnipariksha defaults `consent_publish_name = false` and `consent_publish_audio = false`. Public scoreboards only display examples from consenting volunteers; non-consented volunteers contribute strictly to aggregate counts.

## 7. No-Login Endpoint Rate Limiting, Signed Tokens & Secret Hygiene
- `/api/voice-intake`, `/api/doc-intake`, `/api/post/*`, and `/api/agnipariksha/*` enforce max upload sizes (5 MB / ~30s audio), `Content-Length` validation (`src/lib/intake/content-length.ts`), and per-IP/event rate limits (`src/lib/intake/guards.ts`) to protect Sarvam API credits.
- `PRAMAAN_PROXY_HOPS` (`1` by default) configures how `clientIp()` reads `x-forwarded-for` behind Render's reverse proxy so rate limits cannot be trivially spoofed.
- **Signed Draft & Read-Back Tokens (`src/lib/intake/draft-token.ts`, `src/lib/auth/signed-token.ts`):** Voice/doc intake issues an HMAC-signed `draftToken`; nothing is written to PostgreSQL until `POST /api/cards/confirm` verifies the token. `/api/read-back` similarly requires a signed token so arbitrary text cannot be synthesized via Bulbul.
- **Bad Input & Prompt Injection Guards (`src/lib/safety/bad-input.ts`):** Validates lengths, control characters, and bounds across intake and Post Studio routes.
- **Participant Session Isolation (`src/lib/participant/session.ts`):** Participant accounts (`participants` table) use separate HMAC cookies and cannot access organiser routes or approve/revoke cards.
- **Voice Agent Session Proxy (`src/lib/helpdesk/session.ts`):** Keeps `VOICE_AGENT_API_KEY` strictly server-side, locks sessions to our configured agent, and enforces 5 calls/hr per card, 10/10min per IP, and 40/hr global caps.
- **Naam Yatra Zero-PII Storage (`src/lib/yatra/answers.ts`):** `yatra_answers` persists only aggregate step counts (`spellings`, `own_spellings`, `changed_at`, `broke_at`) and never stores the visitor's name or spellings.
- Automated CI (`Secret Scan (TruffleHog)` and `CodeQL (Actions)`) blocks any committed API key, token, or workflow injection on every PR and push to `main`.

---

## 8. Threat Model & Control Summary

| Threat / Abuse Vector | Implemented Control | Primary File |
| :--- | :--- | :--- |
| Forging Aadhaar / PAN / Passport badges | Normalized + compact regex blocklist (`400 GOV_ID_BLOCKED`) | `src/lib/safety/gov-id-guard.ts` |
| Unbounded Sarvam credit burn on open routes | Per-IP/card/event rate limits + 5 MB / 30s caps + `Content-Length` check | `src/lib/intake/guards.ts`, `content-length.ts` |
| Forging or replaying unconfirmed intake drafts | HMAC-signed `draftToken` + idempotent `POST /api/cards/confirm` | `src/lib/intake/draft-token.ts`, `confirm.ts` |
| Cross-organiser card approval/revocation | SQL `events.organiser_id = session.organiserId` ownership check | `src/app/api/cards/[cardId]/route.ts` |
| Leaking `VOICE_AGENT_API_KEY` to browser | Server-side session proxy locking agent ID + strict call rate caps | `src/lib/helpdesk/session.ts` |
| Spoofing `x-forwarded-for` behind Render proxy | `PRAMAAN_PROXY_HOPS` right-indexed IP extraction | `src/lib/intake/guards.ts` |
| Leaking secrets in commits or PRs | Automated TruffleHog secret scan & CodeQL on every push/PR | `.github/workflows/security.yml` |
| Organiser/Participant session crossover on shared devices | Mutual cookie exclusion: participant login expires `pramaan_session`; organiser login/register expires `pramaan_participant`; role-scoped `SiteHeader` hides organiser controls from participants | `src/lib/participant/session.ts`, `src/app/api/auth/login/route.ts`, `src/app/api/auth/register/route.ts`, `src/components/app/SiteHeader.tsx` |
| Organiser preview text overwriting real participant credentials | `BadgePreview.tsx` restricts `layout.name.text` strictly to `!holder` preview mode so real holder names cannot be corrupted | `src/components/organiser/BadgePreview.tsx` |
| SVG XSS via multi-partner logo uploads | `LogoPicker` restricts uploads to PNG/JPEG/WebP; `LogoSchema` rejects `data:image/svg+xml` and oversized payloads on the server | `src/components/organiser/LogoPicker.tsx`, `src/lib/events/logo.ts`, `src/lib/events/theme.ts` |

---

## 9. Role-Based Session Isolation Audit
- **Strict Dual-Cookie Separation:** Organiser authentication uses `pramaan_session` (HMAC-SHA256 signed, `HttpOnly`, `SameSite=Lax`) and participant accounts use `pramaan_participant` (separate HMAC secret/token domain). Logging into one role explicitly expires the other role's cookie (`Max-Age=0`), ensuring a participant can never inherit an organiser session on a shared device.
- **Server-Side Route Enforcement:** `/app/organiser`, `/app/organiser/events/new`, `/app/organiser/events/[eventId]`, and all mutating `/api/events` & `/api/cards/[cardId]` endpoints verify `pramaan_session` on the server and ignore `pramaan_participant` entirely (returning `401 Unauthorized` or rendering the organiser sign-in form).
- **Role-Scoped Navigation (`SiteHeader.tsx`):** Checks active session state via `GET /api/auth/me` and `GET /api/participant/me` so signed-in participants never see `"My events"` or `"Organisers"` links in the top navbar, while signed-in organisers see their event dashboard cleanly.
