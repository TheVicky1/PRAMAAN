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

## 5. Public QR Verification Flow (`/verify/[cardId]`)
- QR codes encode **only** `https://<domain>/verify/<random-uuid>`.
- `GET /api/verify/[cardId]` joins `cards`, `events`, and `organisers` on the server.
- Returns `VALID` (green), `REVOKED` (red), or `EXPIRED` (amber), issuer name & timestamp, dual-script name, and **"Hear this name"** audio (cloned voice if consented, else Bulbul TTS with `pronunciation_fixes`).

---

## 6. Failure & Degradation Fallback Matrix

| Failure Scenario | Fallback / Mitigation |
| :--- | :--- |
| `105B` misses fields in free speech | Returns `missingFields[]` + localized `followUpQuestion` (switches to 1-field-at-a-time prompt) |
| `105B` returns malformed JSON | `structureFieldsFromSpeech` catches `SyntaxError` and returns safe empty structure |
| `105B` theme prompt fails or key missing | `POST /api/events` falls back to `DEFAULT_THEME` (`#1d4ed8` / `#f59e0b` / `modern`) |
| `Prism` middle-band confidence (`0.40–0.79`) | Never auto-rejects; flags card for human organiser review |
| `Bulbul` input exceeds 2,500 chars | Truncates cleanly at 2,500 chars and sets `truncated: true` |
| `429` Rate Limit or `5xx` from Sarvam | `sarvamFetchJson` retries with exponential backoff (250ms, 500ms) + 20s timeout |
| Add-On 5 product blocked/unavailable | Feature-flagged off; Core 6 flow remains 100% operational |
