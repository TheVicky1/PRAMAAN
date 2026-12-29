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
| 2 | **Document AI** | `/doc-ai/v1/job/parse` or `/job/extract`, then `/job/{id}/status` and `/job/{id}/results` | `src/lib/sarvam/document-ai.ts` → `extractDocument()` | Extracts fields from admission letters/forms (our copy of the file is deleted immediately; Sarvam keeps the job data for 8 days) | **Read** test |
| 3 | **Sarvam 105B** | `sarvam-105b` (`/v2/chat/completions`) | `src/lib/sarvam/llm.ts` → `chatComplete()`, `structureFieldsFromSpeech()` | Speech → JSON fields, prompt → badge theme, ready-post captions | Proposes phonetic respellings for failed names |
| 4 | **Mayura / Translate** | `mayura:v1` (`/translate`, `/transliterate`) | `src/lib/sarvam/mayura.ts` → `translateText()`, `transliterateName()` | Dual-script name rendering & UI/caption translation | **Write** test (round-trip) |
| 5 | **Sarvam Prism** | `/v2/systemone` | `src/lib/sarvam/prism.ts` → `verifyMatchWithPrism()`, `classifyPrismBand()` | Yes/no + probability for spoken-vs-doc name match | Judges spelling variants |
| 6 | **Bulbul** | `bulbul:v4-flash` (`/text-to-speech`) | `src/lib/sarvam/bulbul.ts` → `synthesizeSpeech()` | Voice read-back confirmation & QR *"Hear this name"* | **Say** test |

---

## 3. Add-On 5 Products (All Implemented on `main`)

| # | Product | Endpoint / Mechanism | Wrapper & Route | Feature Added | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 7 | **Content Studio** | `/voices/create`, `/voices/clone` | `src/lib/sarvam/voices.ts` → `/api/voice-clone` | Stores a cloned voice id on the card from a consented sample (signed-in participant who owns the card). API only, no screen yet; `/verify/[cardId]` speaks the name with Bulbul | API only |
| 8 | **Token Factory** | Open model via `/v2/chat/completions` | `src/lib/sarvam/token-factory.ts` → `/api/doc-intake` | Independent second opinion; disagreements with `105B` flag card for organiser | Implemented |
| 9 | **Dictate** | `/v2/dictate` | `src/lib/sarvam/dictate.ts` → `/api/dictate-roster` | Organiser speaks a full roster ("add 12 mentors: ...") into a structured review list | API only, no screen yet |
| 10 | **Voice Agents** | Vendored browser SDK (`src/vendor/sarvam-voice-agents.js`) + server proxy | `src/lib/helpdesk/session.ts` & `status.ts` → `/api/voice-agent/*` | Event help desk answering card approval & badge pickup questions | Implemented (text fallback when `VOICE_AGENT_*` unset) |
| 11 | **Cowork** | MCP server connector | `src/lib/mcp/server.ts` → `/api/mcp` | Organiser lists & approves pending cards via Cowork chat | Implemented |

---

## 3a. Additional Sarvam-Powered Workflows
- **Post Studio (`src/lib/post/writer.ts`, `gender.ts`, `names.ts`):** Uses `Saaras` (`/api/post/listen`, `/api/post/voice`), `105B` (`/api/post/write`, `/api/post/change`), `Mayura` (native/codemix post generation), and `Bulbul` (`/api/read-back`) to turn a 20s spoken story into 4 platform-ready posts.
- **Naam Yatra (`src/lib/yatra/engine.ts`, `stops.ts`):** Demonstrates step-by-step where Indian names break across `Mayura` (transliteration) and `Bulbul` (speech), with pre-recorded playback (`src/lib/yatra/saved.ts`) when offline or conserving credits.
- **Break Test CLI (`scripts/break-test.ts`, `scripts/break-cases.json`):** Automated test harness (`npm run break:test`) probing challenging Indian names against live Sarvam endpoints.

---

## 4. Documented API Quirks & Limits Enforced in Code
1. **105B Reasoning Latency:** `reasoning_effort` is on by default (~8.9s). `chatComplete()` defaults `reasoning_effort: "none"` (~0.3s) for live user flows.
2. **Odia Language Code:** REST `saaras:v4` takes `od-IN` and answers 400 to `or-IN`, so `transcribeSpeech()` sends the code as it is, like `Mayura`, `Bulbul` and `105B`. `or-IN` is only for Dictate and realtime STT; `resolveSarvamLanguageCode(code, "stt")` still returns it for those.
3. **Native Script Requirement:** Indian-language text is always passed in native script (never romanised) to preserve accuracy.
4. **Bulbul 2,500-Char Limit:** `synthesizeSpeech()` rejects empty strings (`400`) and truncates inputs >2,500 characters (`truncated: true`).
5. **Prism Request Shape:** Prism takes `{model: "sarvam-prism", state, questions: {key: {type: "noul", instructions}}}` and answers `{answers: {key: {noul}}}`, where `noul` is the probability of yes. `verifyMatchWithPrism()` returns that number (limited to 0..1) and throws if it is missing.
5a. **Prism Text-Only & Confidence Band:** Prism cannot evaluate audio; pronunciation is judged by the owner in Agnipariksha. Middle-band probabilities (`0.40–0.79`) route to human organiser review.
6. **Document AI Is Job Based:** There is no synchronous extract call. `extractDocument()` starts a job, polls it (45 s deadline) and fetches the results. The start call is never retried. Sarvam keeps job data for 8 days, and the results include a signed link to the uploaded file, which the wrapper does not return.
7. **Bulbul v4-flash Speakers:** Ids look like `aparna_hi_customer`; the older bare names get a 400. `BULBUL_DEFAULT_SPEAKERS` has one per language. The body is `text` and `language_code`.
8. **Live Smoke Test:** Run `npm run smoke:day1` (`scripts/day1-smoke.ts`) to verify `105B`, `Mayura`, `Prism`, and `Bulbul` against your `SARVAM_API_KEY`.

---

## 5. HTTP Client, Retries & Timeout Architecture (`src/lib/sarvam/client.ts`)
- **Shared Client (`sarvamFetchJson`):** All Sarvam wrappers route through `sarvamFetchJson()` so auth headers (`api-subscription-key`), base URL (`SARVAM_API_BASE_URL`), timeouts, and error normalization (`SarvamApiError`) are handled uniformly.
- **Timeout & Retry Policy:** Requests use a 20-second `AbortSignal.timeout` and retry transient `429` / `5xx` responses with exponential backoff (`250ms`, `500ms`). Document AI polling uses a 45-second deadline, and its job-creation POST is never retried to avoid duplicate jobs.
- **Empty Body Resilience:** `sarvamFetchJson` safely handles empty or non-JSON `2xx` responses (e.g., Content Studio voice endpoints).
- **Testability:** Every wrapper accepts optional `fetch` / dependency overrides so all 57 Vitest suites run deterministically offline while `scripts/day1-smoke.ts` and `scripts/break-test.ts` validate live endpoints.

---

## 6. Runtime Configuration & Feature Flags

| Environment Variable | Consuming Module | Effect When Unset |
| :--- | :--- | :--- |
| `SARVAM_API_KEY` | `src/lib/sarvam/client.ts` | Live Sarvam calls fail with `503`/`500`; `POST /api/events` falls back to `DEFAULT_THEME` |
| `SARVAM_SECOND_MODEL` | `src/lib/sarvam/token-factory.ts` | Defaults to `gemma4` for Token Factory second opinion |
| `YATRA_TTS_MODEL` | `src/lib/yatra/engine.ts` | Uses the default Bulbul TTS model |
| `VOICE_AGENT_API_KEY`, `VOICE_AGENT_ORG_ID`, `VOICE_AGENT_WORKSPACE_ID`, `VOICE_AGENT_APP_ID` | `src/lib/helpdesk/session.ts` | Live voice call button is hidden; `HelpDesk` shows read-only text answers |
| `MCP_API_KEY` | `src/app/api/mcp/route.ts` | Rejects Cowork MCP requests (`401` / `503`) |
| `AGNIPARIKSHA_RUN_KEY` | `src/app/api/agnipariksha/run/route.ts` | Blocks unauthorized batch runs (`401`) |
