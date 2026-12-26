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

## 7. No-Login Endpoint Rate Limiting & Secret Hygiene
- `/api/voice-intake` and `/api/doc-intake` enforce max upload sizes (5 MB / ~30s audio) and per-IP/event rate limits to protect Sarvam API credits.
- Automated CI (`Secret Scan (TruffleHog)` and `CodeQL (Actions)`) blocks any committed API key, token, or workflow injection on every PR and push to `main`.
