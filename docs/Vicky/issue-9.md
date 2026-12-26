# Issue #9: Unified Sarvam AI Core 6 SDK Wrapper (`lib/sarvam`) & Day-1 Smoke Test CLI

- **Assignee:** Vicky Patel (`@TheVicky1`)
- **PR:** #27
- **Status:** Completed

## What Was Solved
Implemented the unified, strongly typed Sarvam AI Core 6 SDK wrapper under `src/lib/sarvam/` and the Day-1 live API smoke test CLI (`scripts/day1-smoke.ts`, runnable via `npm run smoke:day1`).

## Approach & How It Was Solved
- **Shared HTTP Client (`src/lib/sarvam/client.ts`):** Handles `SARVAM_API_KEY` validation, configurable timeouts (`AbortController`), automatic retry on `429`/`5xx`, and typed `SarvamApiError`.
- **Core 6 Wrappers:**
  - `saaras.ts`: `saaras:v4` codemix STT with automatic Odia `od-IN` -> `or-IN` mapping.
  - `document-ai.ts`: `/doc-ai/v1/extract` wrapper normalizing extracted text and key-value fields.
  - `llm.ts`: `sarvam-105b` (`/v2/chat/completions`) defaulting `reasoning_effort="none"` for ~0.3s live latency + `structureFieldsFromSpeech()`.
  - `mayura.ts`: `translateText()` and `transliterateName()` using native scripts.
  - `prism.ts`: `/v2/systemone` wrapper + `classifyPrismBand()` 3-band decision (`auto_match`, `needs_review`, `mismatch`).
  - `bulbul.ts`: `bulbul:v4-flash` TTS wrapper enforcing the 2,500-character limit.
- **Day-1 Smoke Test (`scripts/day1-smoke.ts`):** Tests 105B, Mayura, Prism, and Bulbul live endpoints against `SARVAM_API_KEY`.

## Fallbacks & Edge Cases Handled
- **Rate Limits & Transient Errors:** `sarvamFetchJson` retries `429` and `5xx` responses with backoff before raising `SarvamApiError`.
- **Bulbul Character Limit:** Automatically slices inputs exceeding `2500` characters and sets `truncated: true` in the response.
- **Odia Language Code Quirk:** Enforced via `resolveSarvamLanguageCode()` (`or-IN` on Saaras STT, `od-IN` on Mayura/Bulbul/105B).

## Verification & Proof
- `npm run lint` — passed
- `npm run typecheck` — passed
- `npm test` — 3 test files, 15 tests passed (`tests/sarvam-wrappers.test.ts`, `tests/pramaan-contracts.test.ts`, `tests/health.test.ts`)
- `npm run build` — production Next.js build succeeded cleanly
