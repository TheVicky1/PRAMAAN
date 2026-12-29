# PRAMAAN — System Design & End-to-End Flows

> Detailed sequence diagrams, decision matrices, confidence bands, and failure fallback strategies across **PRAMAAN** and **Agnipariksha**.

---

## 1. Decision Authority Matrix (Where Each Decision Is Made)

| Decision | Owner | Rationale |
| :--- | :--- | :--- |
| Is a required field missing or invalid UUID? | **Deterministic Rules in Code (`zod` + `isValidUuid`)** | Must be exact, fast, and 100% repeatable. |
| Is an event prompt requesting a government ID? | **Deterministic Guard (`gov-id-guard.ts`)** | Scans normalized + compact alphanumeric text; never relies on LLM refusal alone. |
| Turning free-form speech into structured fields | **Sarvam 105B (`reasoning_effort="none"`)** | Natural language understanding in codemix Indian speech. |
| Does spoken name match document name? | **Sarvam Prism (`/v2/systemone`) + Human Band** | Automated match when `>= 0.80`; middle-band (`0.40–0.79`) routed to human organiser. |
| Do two models agree on extracted fields? | **Sarvam 105B vs. Token Factory** | Independent second opinion; any disagreement flags the card for organiser review. |
| Is the name spelled and spoken right? | **The Name's Owner (by ear & eye)** | Only the owner knows their true spelling and pronunciation. |

---

## 2. End-to-End Voice Intake & Correction Flow (`/participate/[eventId]`)

```text
Participant (Mobile Browser, Zero Login)
   │
   │  1. Selects language (10 options) & records ~20s intro (max 5 MB)
   ▼
POST /api/voice-intake (size-guarded + rate-limited)
   │
   ├─► 1. Saaras v4 (`transcribeSpeech`)
   │      └─► Maps od-IN -> or-IN; mode="codemix" -> Raw transcript
   │
   ├─► 2. Sarvam 105B (`structureFieldsFromSpeech`, reasoning_effort="none")
   │      └─► Extracts fullNameEn, fields{}, missingFields[], followUpQuestion
   │
   ├─► 3. Mayura (`transliterateName` + `translateText`)
   │      └─► Generates native-script name + translated read-back & social caption
   │
   ├─► 4. PostgreSQL `pronunciation_fixes` Lookup
   │      └─► Substitutes owner-accepted phonetic respelling for TTS if present
   │
   └─► 5. Bulbul v4-flash (`synthesizeSpeech`, <= 2,500 chars)
          └─► Returns readBackAudioBase64 + cardDraft to participant
```

### Voice Correction Loop (`POST /api/voice-correct`)
1. Participant listens to the read-back and taps **Speak a Correction** (e.g., *"My college is NIT Surathkal, not Surat"*).
2. `Saaras v4` transcribes the correction → `105B` patches only the corrected field(s) → `Mayura` updates native-script rendering → `Bulbul` synthesizes a short updated confirmation.

### Confirming (`POST /api/cards/confirm`)
Voice and document intake save nothing. They return a signed `draftToken`, and the card is written only when the participant taps **Looks Good**. Confirming twice saves one card, and a saved card is not changed.

---

## 3. Document Intake + Prism + Token Factory Flow (`POST /api/doc-intake`)

```text
Uploaded Admission Letter / Form (max 5 MB, rate-limited)
   │
   ▼
try {
   Document AI (`extractDocument` -> /doc-ai/v1/extract)
} finally {
   // GUARANTEED immediate deletion of temporary file (zero document retention)
}
   │
   ├─► Sarvam Prism (`verifyMatchWithPrism` -> /v2/systemone)
   │      ├─► yes & prob >= 0.80  -> verdict: "auto_match"
   │      ├─► prob 0.40 .. 0.79   -> verdict: "needs_review" (flagged for organiser)
   │      └─► no or prob < 0.40   -> verdict: "mismatch" (flagged for organiser)
   │
   └─► Token Factory (2nd open model via /v2/chat/completions)
          └─► Independently extracts fields; any mismatch with 105B adds flag_reason
   │
   ▼
INSERT INTO cards (status = 'pending' | 'flagged', prism_confidence, flag_reasons)
```

---

## 4. Agnipariksha 4-Step Evaluation & Gap Number Flow

1. **Consent-First Collection (`/agnipariksha/submit`):** Volunteers submit ~12 items (`own_name`, `surname`, `parent_name`, `hometown`, `college`, `address`) with English spelling, native-script spelling, and voice recording. Granular booleans (`consent_publish_name`, `consent_publish_audio`) default to `false`.
2. **Batch Runner (`POST /api/agnipariksha/run`):**
   - **Hear (`Saaras`):** Spoken audio → transcript vs. `expected_en`.
   - **Read (`Document AI`):** Document image → extracted text vs. ground truth.
   - **Write (`Mayura`):** English → native script → English round-trip vs. `expected_native`.
   - **Say (`Bulbul`):** Synthesizes name → runs automated round-trip TTS→STT check (`auto_passed`).
3. **Owner Judgment (`/agnipariksha/judge`):**
   - Owner listens to Bulbul audio and taps **"That is my name"** (`owner_passed = true`) or **"Needs fix"** (`owner_passed = false`).
   - **Gap Number Formula:**
     $$\text{Gap Number} = \frac{\text{count}(\text{step}=\text{'say'} \land \text{auto\_passed}=\text{true} \land \text{owner\_passed}=\text{false})}{\text{count}(\text{step}=\text{'say'} \land \text{owner\_passed}=\text{false})} \times 100\%$$
4. **Closed-Loop Respelling Fix:** `105B` proposes phonetic respellings for failed names; once the owner confirms by ear, the fix is saved to `pronunciation_fixes` and immediately used by PRAMAAN's live TTS.

---

## 5. Public QR Verification & Audio Flow (`/verify/[cardId]`)
- QR codes encode **only** `https://<domain>/verify/<random-uuid>`.
- `GET /api/verify/[cardId]` joins `cards`, `events`, and `organisers` on the server.
- Returns `VALID` (green), `REVOKED` (red), or `EXPIRED` (amber), issuer name & timestamp, dual-script name, and **"Hear this name"** audio (`GET /api/verify/[cardId]/audio` — always Bulbul TTS with `pronunciation_fixes` applied; a voice id stored by `POST /api/voice-clone` is not played).

---

## 6. Post Studio Flow (`/post` & `/app/participant/post/[cardId]`)
Participants can turn their badge or event experience into a multi-platform post (`linkedin`, `whatsapp`, `x`, `instagram`):
1. **Listen & Extract (`POST /api/post/listen` & `POST /api/post/name`):** Transcribes a ~20s story via `Saaras`, extracts speaker names, event, and one follow-up question (`105B`), and resolves native-script spellings (`names.ts`).
2. **Follow-Up & Voice (`POST /api/post/voice`):** Captures the follow-up answer by voice or text.
3. **4-Angle Generation (`POST /api/post/write`):** Generates 4 distinct post angles (`story`, `proud`, `funny`, `thanks`) in English, native script, or codemix (`writer.ts` + `gender.ts` to avoid gendered verb assumptions in Indian languages).
4. **Refinement, Media & Preview (`POST /api/post/change`, `PostPreview.tsx`, `TalkingPost.tsx`, `MovingPost.tsx`):** Lets the user iterate on tone/design, attach a photo or generate an on-device canvas video, preview the full uncut post in a modal `<dialog>`, and share without exposing card IDs or QR codes.

---

## 7. Participant Accounts & Badge Claiming (`/app/participant`)
- Separate from `organisers` (`participants` table + `src/lib/participant/session.ts`).
- `POST /api/participant/register`, `/login`, `/logout`, `/me` manage participant sessions.
- `POST /api/cards/confirm` returns a signed `claimToken` (`src/lib/participant/claim.ts`) so a participant can sign in later and attach previously created badges (`cards.participant_id`) via `GET/POST /api/participant/cards`.

---

## 8. Voice Agent Help Desk Flow (`HelpDesk.tsx` & `/api/voice-agent/*`)
- Mounted on `SentStep.tsx` (after submitting a badge) and `/verify/[cardId]`.
- `GET /api/voice-agent/status?cardId=<uuid>` (`src/lib/helpdesk/status.ts`) returns strictly read-only approval and pickup answers without leaking PII.
- `GET /api/voice-agent/session/[...path]` (`src/lib/helpdesk/session.ts`) proxies Sarvam Voice Agents session creation server-side (keeping `VOICE_AGENT_API_KEY` off the client) with strict rate caps (5/hr per card, 10/10min per IP, 40/hr global) and a 3-minute call timer.
- If `VOICE_AGENT_*` env vars are absent or mic permission is denied, `HelpDesk` gracefully degrades to text-only Q&A.

---

## 9. Naam Yatra Flow (`/yatra` & `/api/yatra/*`)
- Interactive step-by-step walkthrough (`src/components/yatra/`) demonstrating how real Indian names change or break across `Mayura` (transliteration) and `Bulbul` (speech).
- Supports both live execution (`POST /api/yatra/stop`) and pre-recorded saved journeys (`src/lib/yatra/saved.ts`) that play back cleanly without spending live Sarvam credits.
- `POST /api/yatra/answer` records only anonymous counts (`spellings`, `own_spellings`, `changed_at`, `broke_at`) in `yatra_answers`.

---

## 10. Failure & Degradation Fallback Matrix

| Failure Scenario | Fallback / Mitigation |
| :--- | :--- |
| `105B` misses fields in free speech | Returns `missingFields[]` + localized `followUpQuestion` (switches to 1-field-at-a-time prompt) |
| `105B` returns malformed JSON | `structureFieldsFromSpeech` catches `SyntaxError` and returns safe empty structure |
| `105B` theme prompt fails or key missing | `POST /api/events` falls back to `DEFAULT_THEME` (`#1d4ed8` / `#f59e0b` / `modern`) |
| `Prism` middle-band confidence (`0.40–0.79`) | Never auto-rejects; flags card for human organiser review |
| `Bulbul` input exceeds 2,500 chars | Truncates cleanly at 2,500 chars and sets `truncated: true` |
| `429` Rate Limit or `5xx` from Sarvam | `sarvamFetchJson` retries with exponential backoff (250ms, 500ms) + 20s timeout |
| `VOICE_AGENT_*` env vars not set | `HelpDesk` hides live voice call button and serves instant read-only text answers |
| Add-On 5 product blocked/unavailable | Feature-flagged off; Core 6 flow remains 100% operational |

---

## 11. Card State Lifecycle & Transition Rules

```text
  [Voice / Doc Intake]
         │
         ▼  (returns signed draftToken; nothing written to DB yet)
  POST /api/cards/confirm
         │
         ├──► No mismatches & all required fields present ──► status = 'pending'
         └──► Missing fields, Prism < 0.80, or Token Factory disagreement ──► status = 'flagged'
                                                                                                │
         ┌──────────────────────────────────────────────────────────────────────────────────────┘
         ▼
  Organiser Review (/app/organiser or Cowork MCP /api/mcp)
         ├──► Approve ──► status = 'valid' (sets approved_by, approved_at; unlocks /verify/[cardId] & Post Studio badge)
         ├──► Revoke  ──► status = 'revoked' (immediately blocks verification on /verify/[cardId])
         └──► Flag    ──► status = 'flagged' (optional reason added to flag_reasons)
```

---

## 12. Rate Limiting & Credit Protection Matrix (`src/lib/intake/guards.ts`, `src/lib/helpdesk/session.ts`)

| Endpoint | Limit Scope | Max Upload / Body | Enforcement |
| :--- | :--- | :--- | :--- |
| `POST /api/voice-intake` | Per client IP and route | 5 MB audio (`AUDIO_MIME_TYPES`) | `429 RATE_LIMITED` with `Retry-After` |
| `POST /api/voice-correct` | Per client IP | 5 MB audio + `draftToken` | `429 RATE_LIMITED` |
| `POST /api/doc-intake` | Per client IP | 5 MB PDF / PNG / JPEG | `429 RATE_LIMITED` + `try/finally` cleanup |
| `POST /api/post/*` | Per client IP (`src/lib/post/http.ts`) | 5 MB audio (`/listen`) / 64 KB JSON body, 1,500 chars per answer (`ANSWER_LIMIT`) | `429 RATE_LIMITED` |
| `GET /api/voice-agent/session/*` | 5/hr card · 10/10m IP · 40/hr global | Read-only session token | `429` + 3-min client call timer |
| `POST /api/agnipariksha/run` | `AGNIPARIKSHA_RUN_KEY` bearer auth | Batch-throttled | Rejects unauthorized callers (`401`) |

---

## 13. Standardized API Error & HTTP Status Contract
Most API routes return structured JSON errors (`{ error, code }`; some, such as organiser auth failures, return `{ error }` only) so client flows (`toProblem()` in `src/components/participate/participate-api.ts`) render localized, actionable recovery prompts:

| HTTP Status | Error Code | Trigger Condition |
| :--- | :--- | :--- |
| `400` | `BAD_REQUEST` / `GOV_ID_BLOCKED` | Invalid schema, malformed UUID, or government ID lookalike prompt |
| `401` | `NOT_LOGGED_IN` / `WRONG_LOGIN` / `INVALID_LINK` | Participant not signed in, wrong participant login, or invalid Agnipariksha link (organiser and Agnipariksha run auth failures return `{ error: "Unauthorized" }` with no code; MCP returns a JSON-RPC error) |
| `404` | `NOT_FOUND` / `CARD_NOT_FOUND` / `EVENT_NOT_FOUND` | Unknown `eventId`, `cardId`, or `resultId` |
| `411` | `LENGTH_REQUIRED` | Missing or non-positive `Content-Length` on guarded upload/JSON routes |
| `413` | `TOO_LARGE` / `AUDIO_TOO_LARGE` | Upload exceeds 5 MB or body exceeds route cap |
| `422` | `NOTHING_HEARD` / `EMPTY_TRANSCRIPT` / `AUDIO_REJECTED` / `UNREADABLE` | Empty/unintelligible audio transcript, rejected recording, or unreadable document |
| `429` | `RATE_LIMITED` | Exceeded per-IP/card/event request quota (includes `Retry-After`) |
| `502` / `503` | `SARVAM_ERROR` / `NOT_CONFIGURED` / `UPSTREAM_BUSY` | Upstream Sarvam error after retries or unconfigured optional env var |
