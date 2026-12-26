# Issue #9: Unified Sarvam AI Core 6 SDK Wrapper (`lib/sarvam`) & Day-1 Smoke Test CLI

- **Issue:** [#9](https://github.com/TheVicky1/PRAMAAN/issues/9)
- **PR:** [#27](https://github.com/TheVicky1/PRAMAAN/pull/27) (forensic follow-up in [#28](https://github.com/TheVicky1/PRAMAAN/pull/28))
- **Assignee:** Vicky Patel (`@TheVicky1`)
- **Labels:** `priority:P0`, `area:backend`, `owner:Vicky`
- **Status:** Completed & Merged (`main`)

---

## 1. Objective & Context
Both **PRAMAAN** (live voice/document intake, read-back, mismatch checking) and **Agnipariksha** (4-step batch name evaluation) rely on the same **Core 6 Sarvam AI products**. Centralizing all API calls in `src/lib/sarvam/` prevents duplicated fetch/auth/retry logic, enforces documented model constraints (such as `reasoning_effort="none"` on `105B` and Odia `or-IN` vs `od-IN`), and ensures every Sarvam product claimed in the hackathon submission is cleanly traceable in public code.

---

## 2. Files Created & Modified

| File | Purpose |
| :--- | :--- |
| `src/lib/sarvam/client.ts` | Shared HTTP client (`sarvamFetchJson`), `getSarvamApiKey()`, `AbortController` timeouts, `429`/`5xx` retries, and `SarvamApiError` |
| `src/lib/sarvam/saaras.ts` | `transcribeSpeech()` using `saaras:v4` (codemix STT) with Odia `od-IN` → `or-IN` mapping |
| `src/lib/sarvam/document-ai.ts` | `extractDocument()` calling `/doc-ai/v1/extract` and normalizing extracted text + fields |
| `src/lib/sarvam/llm.ts` | `chatComplete()` (`sarvam-105b`, `reasoning_effort="none"`) and `structureFieldsFromSpeech()` |
| `src/lib/sarvam/mayura.ts` | `translateText()` (`mayura:v1`) and `transliterateName()` for native-script conversion |
| `src/lib/sarvam/prism.ts` | `verifyMatchWithPrism()` (`/v2/systemone`) and `classifyPrismBand()` 3-band classifier |
| `src/lib/sarvam/bulbul.ts` | `synthesizeSpeech()` (`bulbul:v4-flash`) enforcing the 2,500-char limit & empty-text guard |
| `src/lib/sarvam/index.ts` | Unified barrel exports for downstream API routes |
| `scripts/day1-smoke.ts` | Live Day-1 Smoke Test CLI (`npm run smoke:day1`) testing 105B, Mayura, Prism, and Bulbul |
| `package.json` | Added `"smoke:day1"` script |
| `tests/sarvam-wrappers.test.ts` | 8 comprehensive mocked unit tests covering all 6 wrappers, retries, and edge cases |

---

## 3. Core 6 Wrapper Specifications & Constraints

| Module | Function(s) | Model / Endpoint | Key Guardrail / Behavior |
| :--- | :--- | :--- | :--- |
| `client.ts` | `sarvamFetchJson` | `SARVAM_API_BASE_URL` | Sends `api-subscription-key`, 20s timeout, retries `429`/`500`/`502`/`503`/`504` with backoff |
| `saaras.ts` | `transcribeSpeech` | `saaras:v4` (`/speech-to-text`) | Auto-resolves `od-IN` → `or-IN`; defaults to `mode="codemix"` |
| `document-ai.ts` | `extractDocument` | `/doc-ai/v1/extract` | Coerces all extracted `fields` values to trimmed strings; caller deletes temp file in `try/finally` |
| `llm.ts` | `chatComplete`, `structureFieldsFromSpeech` | `sarvam-105b` (`/v2/chat/completions`) | Defaults `reasoning_effort="none"` (~0.3s vs ~8.9s); safely parses & normalizes JSON fields |
| `mayura.ts` | `translateText`, `transliterateName` | `/translate`, `/transliterate` | Preserves native Indian scripts; avoids romanised text |
| `prism.ts` | `verifyMatchWithPrism`, `classifyPrismBand` | `/v2/systemone` | Clamps probability to `[0, 1]`; maps `>=0.80` yes → `auto_match`, `0.40–0.79` → `needs_review`, `<0.40`/no → `mismatch` |
| `bulbul.ts` | `synthesizeSpeech` | `bulbul:v4-flash` (`/text-to-speech`) | Rejects empty strings (`400`); truncates >2,500 chars and returns `truncated: true` |

---

## 4. Fallbacks, Forensic Fixes & Edge Cases Handled
1. **Malformed LLM JSON Guard (`llm.ts`):** `structureFieldsFromSpeech()` wraps `JSON.parse()` in a `try/catch` and normalizes all `fields` values to `Record<string, string>` (filtering `null`/`undefined`) so non-string LLM outputs never crash downstream callers.
2. **Empty TTS Guard (`bulbul.ts`):** Rejects whitespace-only inputs before making a network call, throwing `SarvamApiError(..., 400)`.
3. **Odia Endpoint Quirk (`saaras.ts` vs `mayura.ts`/`bulbul.ts`):** Enforced automatically through `resolveSarvamLanguageCode()` so callers always pass `"od-IN"` without needing to remember endpoint-specific overrides.
4. **`.env.local` Auto-Loading (`day1-smoke.ts`):** Loads `.env.local` via `process.loadEnvFile(".env.local")` when present so `npm run smoke:day1` works out of the box locally.

---

## 5. Downstream Usage Notes for Teammates
- **Abhinav (`#12`, `#13`):** Import `transcribeSpeech`, `structureFieldsFromSpeech`, `transliterateName`, `translateText`, `synthesizeSpeech`, `extractDocument`, and `verifyMatchWithPrism` from `@/lib/sarvam`.
- **Mahak (`#22`):** Reuse the exact same `@/lib/sarvam` functions inside `POST /api/agnipariksha/run` so Agnipariksha tests the identical code paths used in production.

---

## 6. Verification & Proof
- `npm run lint` — passed (0 errors)
- `npm run typecheck` — passed (0 errors)
- `npm test` — 3 test files, 15 tests passed (`tests/sarvam-wrappers.test.ts`: 8/8 passed)
- `npm run build` — production Next.js build succeeded cleanly
- GitHub Actions (`Node.js CI`, `CI Gate`, `Repo & Workflow Hygiene`, `Secret Scan (TruffleHog)`, `CodeQL (Actions)`, `Conventional PR Title`, `PR Size & Hygiene`) — all passed
