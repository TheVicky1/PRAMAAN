# PRAMAAN — System Design & End-to-End Flows

> Deep-dive technical sequence flows, failure fallbacks, and latency targets for **PRAMAAN** and **Agnipariksha**.

---

## 1. End-to-End Voice Intake & Read-Back Flow (`/participate/[eventId]`)

```text
Participant (Mobile, No Login)
   │
   │  1. Speaks ~20s in native language (e.g., Hindi, Tamil, Odia)
   ▼
POST /api/voice-intake (max 5 MB, IP/event rate-limited)
   │
   ├─► Saaras v4 (STT, codemix) [Odia mapped to or-IN]
   │      └─► Raw transcript
   │
   ├─► Sarvam 105B (/v2/chat/completions, reasoning_effort="none")
   │      └─► Structured JSON fields + missing_fields[] + follow_up_question
   │
   ├─► Mayura (Transliterate / Translate) [native script only]
   │      └─► full_name_native + translated read-back text
   │
   ├─► pronunciation_fixes lookup (PostgreSQL)
   │      └─► Applies owner-accepted respelling for TTS if known tricky name
   │
   └─► Bulbul v4-flash (TTS, <= 2,500 chars)
          └─► Short confirmation audio returned to participant
```

### Voice Correction Loop (`POST /api/voice-correct`)
1. Participant hears read-back and taps **Speak a Correction** (e.g., *"My surname is Patel, not Patil"*).
2. `Saaras v4` transcribes correction -> `105B` (`reasoning_effort="none"`) patches only the changed field(s) -> `Mayura` updates native script -> `Bulbul` reads back the updated field.

---

## 2. Document Intake + Prism + Token Factory Flow (`POST /api/doc-intake`)

```text
Uploaded Letter / Form (max 5 MB)
   │
   ▼
try {
   Document AI (/doc-ai/v1) ──► Extracted fields (name, ID, college, course)
} finally {
   fs.unlinkSync(tempFilePath) // GUARANTEED immediate deletion (zero retention)
}
   │
   ├─► Sarvam Prism (/v2/systemone)
   │      ├─► Compares spoken name vs document name (yes/no + probability)
   │      └─► Middle-band confidence (e.g. 0.40–0.75) => flags for Organiser
   │
   └─► Token Factory (2nd open model via /v2/chat/completions)
          └─► Independent extraction; any field disagreement => flags for Organiser
```

---

## 3. Agnipariksha 4-Step Evaluation & Gap Number Flow

1. **Collection (`/agnipariksha/submit`):** Volunteer records ~12 items with English spelling, native-script spelling, and explicit `consent_publish_name` / `consent_publish_audio` flags.
2. **Batch Runner (`POST /api/agnipariksha/run`):**
   - **Hear:** `Saaras v4` transcript vs `expected_en`
   - **Read:** `Document AI` extraction vs document ground truth
   - **Write:** `Mayura` English -> native -> English round-trip vs `expected_native`
   - **Say:** `Bulbul v4-flash` audio -> `auto_passed` via round-trip TTS->STT check
3. **Owner Judgment (`/agnipariksha/judge`):**
   - Name owner listens to Bulbul output and taps **"That is my name"** (`owner_passed = true`) or **"Needs fix"** (`owner_passed = false`).
   - **Gap Number:** `% of owner-rejected "Say" items where auto_passed == true`.
4. **Fix Loop:** `105B` proposes phonetic respellings -> owner confirms -> saved in `pronunciation_fixes` for PRAMAAN's live read-back.

---

## 4. Public QR Verification Flow (`/verify/[cardId]`)
- QR code encodes **only** `https://<domain>/verify/<random-uuid>`.
- Server queries Render PostgreSQL (`cards` joined with `events` & `organisers`).
- Returns `VALID` / `REVOKED` / `EXPIRED`, issuer name, timestamp, dual-script name, and **"Hear this name"** audio (Content Studio clone if consented, else Bulbul TTS with `pronunciation_fixes`).

---

## 5. Failure Fallbacks
| Failure Mode | Fallback Strategy |
| :--- | :--- |
| `105B` free-speech extraction misses fields | Return `missing_fields[]` and prompt participant one field at a time |
| `Prism` middle-band confidence | Never auto-reject; route to Organiser Review Queue as `flagged` |
| `Odia` STT endpoint mismatch | Auto-map `od-IN` -> `or-IN` inside `src/lib/sarvam/saaras.ts` |
| `Bulbul` > 2,500 chars | Truncate read-back template to core fields (Name, Role, College) |
| Add-on 5 product unavailable | Feature-flag off; Core 6 flow remains 100% functional |
