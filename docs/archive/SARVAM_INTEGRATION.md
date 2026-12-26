# PRAMAAN — Sarvam AI Integration Specification (All 11 Products)

> **Rule:** Every product claimed on the hackathon submission must have a real, working call in the public repository (`src/lib/sarvam/` and API routes). Core 6 are built first; Add-On 5 are switched on only when verified end-to-end.

---

## 1. Core 6 Products (Required for MVP)

| # | Product | Endpoint / Model | Usage in PRAMAAN | Usage in Agnipariksha | Critical Constraints |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | **Saaras** | `saaras:v4` (STT, codemix) | Voice intake & corrections | **Hear** test | Map Odia `od-IN` -> `or-IN` for realtime STT |
| 2 | **Document AI** | `/doc-ai/v1` extract | Admission letter / form extraction | **Read** test | Delete source file immediately in `try/finally` |
| 3 | **Sarvam 105B** | `/v2/chat/completions` | Speech -> JSON, prompt -> theme, ready-post caption | Propose phonetic respellings | Set `reasoning_effort="none"` (0.3s vs 8.9s) |
| 4 | **Mayura / Translate** | `translate` & `transliterate` | Dual-script name & UI translation | **Write** test (round-trip) | Always pass Indian text in native script (not romanised) |
| 5 | **Sarvam Prism** | `/v2/systemone` | Spoken vs document name match + probability | Judge spelling variants | Text-only; keep middle-band for human review |
| 6 | **Bulbul** | `bulbul:v4-flash` (TTS) | Read-back confirmation & QR "Hear this name" | **Say** test | Max 2,500 chars; no pause/emphasis markup |

---

## 2. Add-On 5 Products (Enabled Only When End-to-End Complete)

| # | Product | Endpoint / Integration | Feature | Pre-Check Required |
| :--- | :--- | :--- | :--- | :--- |
| 7 | **Content Studio** | `/voices/create`, `/voices/clone` | Verification page speaks name in holder's cloned voice (10s consented sample) | Clone quality on phone mic |
| 8 | **Token Factory** | Open model via `/v2/chat/completions` | Independent second opinion; disagreements with 105B flag card | Verify available open models on API key |
| 9 | **Dictate** | `/v2/dictate` | Organiser speaks full roster in one go ("add 12 mentors: ...") | Verify Indian names survive cleanup |
| 10 | **Voice Agents** | Web widget + `/api/voice-agent/status` | Event help desk ("Is my card approved?") | Verify tool call to status endpoint |
| 11 | **Cowork** | `/api/mcp` MCP server | Organiser manages/approves pending cards from Cowork chat | Verify account has Cowork access |

---

## 3. Code Mapping & Smoke Testing
All Core 6 wrappers are implemented in `src/lib/sarvam/` and exported via `src/lib/sarvam/index.ts`:
- `src/lib/sarvam/saaras.ts` — `transcribeSpeech()` (`saaras:v4`, auto-maps Odia `od-IN` → `or-IN`)
- `src/lib/sarvam/document-ai.ts` — `extractDocument()` (`/doc-ai/v1/extract`)
- `src/lib/sarvam/llm.ts` — `chatComplete()` & `structureFieldsFromSpeech()` (`sarvam-105b`, `reasoning_effort="none"`)
- `src/lib/sarvam/mayura.ts` — `translateText()` & `transliterateName()`
- `src/lib/sarvam/prism.ts` — `verifyMatchWithPrism()` & `classifyPrismBand()`
- `src/lib/sarvam/bulbul.ts` — `synthesizeSpeech()` (`bulbul:v4-flash`, 2,500-char limit)
- `scripts/day1-smoke.ts` — Live smoke test CLI (`npm run smoke:day1`)

## 4. Removal Test Standard
If Sarvam is removed from PRAMAAN, the app cannot hear speech, read documents, structure fields, transliterate scripts, cross-check mismatches, or speak names—only a static card layout and QR code remain.
