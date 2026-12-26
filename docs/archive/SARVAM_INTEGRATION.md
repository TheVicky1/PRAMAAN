# PRAMAAN — Sarvam AI Integration Specification (All 11 Products)

> **Hackathon Verification Rule:** The leaderboard counts a Sarvam product *only* when a real feature in the public repository calls it. Every product claimed below is wired into `src/lib/sarvam/` and Next.js API routes.

---

## 1. The Removal Test (Sarvam Depth Standard)
> **Take Sarvam out of PRAMAAN and what remains?**  
> Without Sarvam, PRAMAAN cannot hear spoken introductions (`Saaras`), read admission letters (`Document AI`), structure free speech or generate templates (`105B`), transliterate Indian scripts (`Mayura`), cross-check mismatches (`Prism`), speak confirmations (`Bulbul`), clone consented voices (`Content Studio`), cross-verify with a second model (`Token Factory`), transcribe spoken rosters (`Dictate`), answer attendee help-desk questions (`Voice Agents`), or accept conversational approvals (`Cowork`). **Only a static card layout and a QR code remain.**

---

## 2. Core 6 Products (MVP Critical Path — Implemented in `src/lib/sarvam/`)

| # | Product | Model / Endpoint | Wrapper File & Function | Role in PRAMAAN | Role in Agnipariksha |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | **Saaras** | `saaras:v4` (`/speech-to-text`, `mode="codemix"`) | `src/lib/sarvam/saaras.ts` → `transcribeSpeech()` | Transcribes 20s multilingual speech & voice corrections | **Hear** test |
| 2 | **Document AI** | `/doc-ai/v1/extract` | `src/lib/sarvam/document-ai.ts` → `extractDocument()` | Extracts fields from admission letters/forms (source file deleted immediately) | **Read** test |
| 3 | **Sarvam 105B** | `sarvam-105b` (`/v2/chat/completions`) | `src/lib/sarvam/llm.ts` → `chatComplete()`, `structureFieldsFromSpeech()` | Speech → JSON fields, prompt → badge theme, ready-post captions | Proposes phonetic respellings for failed names |
| 4 | **Mayura / Translate** | `mayura:v1` (`/translate`, `/transliterate`) | `src/lib/sarvam/mayura.ts` → `translateText()`, `transliterateName()` | Dual-script name rendering & UI/caption translation | **Write** test (round-trip) |
| 5 | **Sarvam Prism** | `/v2/systemone` | `src/lib/sarvam/prism.ts` → `verifyMatchWithPrism()`, `classifyPrismBand()` | Yes/no + probability for spoken-vs-doc name match | Judges spelling variants |
| 6 | **Bulbul** | `bulbul:v4-flash` (`/text-to-speech`) | `src/lib/sarvam/bulbul.ts` → `synthesizeSpeech()` | Voice read-back confirmation & QR *"Hear this name"* | **Say** test |

---

## 3. Add-On 5 Products (Switched On Only When End-to-End Verified)

| # | Product | Endpoint / Mechanism | Planned Route / Owner | Feature Added | Pre-Flight Check |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 7 | **Content Studio** | `/voices/create`, `/voices/clone` | `/api/voice-clone` (Abhinav, `#14`) | Speaks name on `/verify/[cardId]` in holder's own cloned voice (10s consented sample) | Clone quality on phone mic |
| 8 | **Token Factory** | Open model via `/v2/chat/completions` | `/api/doc-intake` (Abhinav, `#13`) | Independent second opinion; disagreements with `105B` flag card for organiser | Verify open models on key |
| 9 | **Dictate** | `/v2/dictate` | `/api/dictate-roster` (Abhinav, `#14`) | Organiser speaks a full roster ("add 12 mentors: ...") into a structured review list | Verify Indian names survive cleanup |
| 10 | **Voice Agents** | Web widget + status tool | `/api/voice-agent/status` (Mahak, `#19`) | Event help desk answering card approval & badge pickup questions | Tool call to status lookup |
| 11 | **Cowork** | MCP server connector | `src/lib/mcp/server.ts` & `src/app/api/mcp/route.ts` (Vicky, `#11` — implemented) | Organiser lists & approves pending cards via Cowork chat | Verify Cowork account access |

---

## 4. Documented API Quirks & Limits Enforced in Code
1. **105B Reasoning Latency:** `reasoning_effort` is on by default (~8.9s). `chatComplete()` defaults `reasoning_effort: "none"` (~0.3s) for live user flows.
2. **Odia Language Code:** `resolveSarvamLanguageCode("od-IN", "stt")` returns `"or-IN"` for `saaras:v4`, and `"od-IN"` for `Mayura`, `Bulbul`, and `105B`.
3. **Native Script Requirement:** Indian-language text is always passed in native script (never romanised) to preserve accuracy.
4. **Bulbul 2,500-Char Limit:** `synthesizeSpeech()` rejects empty strings (`400`) and truncates inputs >2,500 characters (`truncated: true`).
5. **Prism Text-Only & Confidence Band:** Prism cannot evaluate audio; pronunciation is judged by the owner in Agnipariksha. Middle-band probabilities (`0.40–0.79`) route to human organiser review.
6. **Live Smoke Test:** Run `npm run smoke:day1` (`scripts/day1-smoke.ts`) to verify `105B`, `Mayura`, `Prism`, and `Bulbul` against your `SARVAM_API_KEY`.
