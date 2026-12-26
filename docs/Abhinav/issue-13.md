# Issue #13: Document intake with Prism cross-check and Token Factory second opinion

- Issue: [#13](https://github.com/TheVicky1/PRAMAAN/issues/13)
- PR: #TBD
- Assignee: Abhinav Singh (`@OfficialAbhinavSingh`)
- Status: built and tested with mocks. Not yet run against the live Sarvam API or a real database.

## 1. What Was Solved

`POST /api/doc-intake` takes an admission letter or form (PDF, PNG or JPEG, up to 5 MB), reads the card fields from it, checks the result three ways, and saves a card as `pending` or `flagged`.

The three checks:

1. Prism compares the name the holder spoke with the name on the document (only when a `spokenDraft` is sent).
2. A second open model from Token Factory reads the same text. Any value it reads differently from 105B becomes a flag reason.
3. Every field the event asks for must be present.

A card with one or more flag reasons is saved as `flagged`, so an organiser looks at it. A card with none is saved as `pending`.

## 2. Files

| File | Purpose |
| :--- | :--- |
| `src/app/api/doc-intake/route.ts` | Thin handler: form parsing, guards, status codes |
| `src/lib/intake/doc-intake.ts` | The pipeline, `saveCard`, `releaseUpload` |
| `src/lib/intake/doc-fields.ts` | Pure helpers: tolerant JSON parsing, comparison, flag reasons, status |
| `src/lib/intake/guards.ts` | Shared size and rate limit guards (same file as the other intake branches) |
| `src/lib/sarvam/token-factory.ts` | New wrapper for the second model |
| `tests/issue-13-doc-fields.test.ts` | 11 unit tests |
| `tests/issue-13-doc-intake-route.test.ts` | 21 route and pipeline tests |
| `.env.example` | Adds `SARVAM_SECOND_MODEL` |

## 3. Approach & How It Was Solved

Request: multipart form with `document` (file), `eventId` (uuid), `languageCode` (one of the 10 codes), and optional `spokenDraft` (JSON string: `fullNameEn`, `fullNameNative`, `fields`).

Response: `201` with exactly `DocIntakeResponse`. Errors are `ApiErrorResponse` with a `code`.

Steps, in order:

1. Guards. Content-Length over the limit gives 413 before the body is read. Then file size (413), type (415), form fields (400), rate limit of 5 uploads per minute per IP and event (429 with `Retry-After`). The first bytes must match the declared type (415).
2. Load the event's `theme_config.fields`. 404 if the event does not exist. `name` is dropped from the list because the name travels as `fullNameEn`.
3. `extractDocument` (existing wrapper). The upload is wiped right after this call returns or throws.
4. 105B (`chatComplete`) turns the text into `{fullNameEn, fields}`. The parser accepts code fences and prose around the JSON, keeps only the event's fields, and caps each value at 200 characters.
5. In parallel: `verifyMatchWithPrism` (only when both a spoken name and a document name exist) and the Token Factory model with the same prompt.
6. Names. The holder's spoken name is kept when there is one. The document name is never swapped in silently; a difference only adds a flag reason. With no spoken draft, the document name is used.
7. Native name. The spoken draft's native name is used when the spoken name is kept. Otherwise `transliterateName` makes it from the English name.
8. `saveCard` inserts into `cards` with `prism_confidence` and `flag_reasons`.

Flag reasons are plain sentences, for example:

- `Prism confidence 0.54: spoken "Karthik Rao" vs document "Kartik Rao"`
- `Second model read college as "IIT Bombay", first model read "IIT Madras"`
- `Second model found no role, first model read "Mentor"`
- `Spoken college "IIT Bombay" differs from document "IIT Madras"`
- `Missing required field: role`

Two readings count as the same when they match after removing case, whitespace and punctuation.

Token Factory: `POST /v2/chat/completions` with the model id from `SARVAM_SECOND_MODEL` (default `gemma4`), `reasoning_effort: "low"`, `max_tokens: 2048`, 30 s timeout, no retry.

### Document retention

What we do: the upload is read into memory once. It is never written to disk, never stored in the database, and never logged. `releaseUpload` overwrites the buffer with zeros and drops the reference. It runs in a `finally` right after extraction, again in a `finally` around the whole pipeline, and again in the route. No temp file is used.

The extracted full text is also not stored, logged or returned. Only the capped field values reach the card.

What we do not control: Sarvam keeps Document AI job data for 8 days on their side. So the honest wording for users is "we do not keep your document", not "zero retention".

### Known gap in the wrapper this route calls

The existing `extractDocument` wrapper posts to `/doc-ai/v1/extract`, a synchronous endpoint that the Sarvam docs do not list. The documented API is an async job: submit to `/doc-ai/v1/job/extract`, poll the status, then fetch the results. The wrapper needs that job flow with a polling deadline. The fix is tracked on #9. This route calls the wrapper by its current signature (`fileBuffer`, `filename`, `mimeType`, `prompt`), so it should need no change when the wrapper is fixed. Until then the route will likely return 502 against the live API.

The Prism wrapper also fills in a default probability (0.85 or 0.2) when the API reply has none. That belongs to the same #9 fix. This route never invents a number itself: `prismConfidence` is `null` when Prism was skipped or failed.

### If the confirm flow on #12 is accepted

This route saves a card at intake. The voice route does not. If the draft token and confirm route proposed on #12 go in, this route should return a draft and a token instead of saving, so both paths save in one place after the holder confirms. The save is isolated in `saveCard` in `src/lib/intake/doc-intake.ts`, so that change stays in one function and the response type.

## 4. Fallbacks & Edge Cases Handled

| Case | Result |
| :--- | :--- |
| File over 5 MB, or Content-Length over the limit | 413 |
| Type other than PDF, PNG, JPEG, or bytes that do not match the type | 415 |
| Bad `languageCode`, `eventId`, `spokenDraft`, or no file | 400 |
| Unknown event | 404, no Sarvam call |
| More than 5 uploads a minute from one IP for one event | 429 with `Retry-After` |
| Document AI fails | 502, nothing saved |
| Document AI or 105B times out | 504, nothing saved |
| Document has no readable text | 422 `DOCUMENT_UNREADABLE` |
| 105B fails or returns no JSON | 502 `STRUCTURE_FAILED`, nothing saved |
| No name in the document and no spoken name | 422 `NAME_NOT_FOUND` |
| Prism fails | Card saved as `flagged`, reason says the name check could not run, `prismConfidence` null |
| Second model fails or returns no JSON | Card saved as `flagged`, reason says the second check could not run |
| Transliteration fails | English name shown as native name, card `flagged` with a reason |
| Database insert fails | 500 with a fixed message (the real error is not returned) |

The holder's file name is not sent to Sarvam. A fixed name such as `document.pdf` is used.

The rate limiter is in memory, so it counts per server instance.

## 5. Downstream Usage Notes

- Frontend: send `multipart/form-data`. On 201, show `flagReasons` only to organisers. `extractedFields` is what the document said; the saved card fields prefer the holder's spoken values where both exist.
- Organiser queue: flagged cards show up in `GET /api/cards?status=flagged` with `flagReasons` ready to display.
- Proposed contract change (not made here): none needed for this route. If #12's confirm flow is accepted, `DocIntakeResponse` would need a draft token in place of `cardId`.

## 6. Verification & Proof

Everything below ran locally on the branch. All Sarvam calls and the database are mocked: `@/lib/sarvam` is module-mocked, the Token Factory wrapper runs for real against a mocked `fetch`, and `dbQuery` is a spy. Nothing here was run against the live Sarvam API or a real Postgres.

- `npm run lint`: passed, no errors
- `npm run typecheck`: passed
- `npm test`: 7 files, 63 tests passed (32 new: 11 in `issue-13-doc-fields`, 21 in `issue-13-doc-intake-route`)
- `npm run build`: passed, `/api/doc-intake` listed as a dynamic route

Retention tests:

- The upload is zeroed and dropped when extraction throws, and when the event lookup throws.
- The upload is already zeroed by the time 105B is called.
- The SQL insert parameters and the response contain no buffer, no file bytes (raw or base64) and no extracted full text.
- Removing the two lines in `releaseUpload` makes three of these tests fail, so they do test the release.

Still needs a live run:

- Document AI end to end, after the wrapper fix on #9.
- Whether `gemma4` returns clean JSON at `reasoning_effort: "low"` within 2048 tokens.
- Prism probabilities on real near-miss names, to see that the 0.8 and 0.4 bands sit in a sensible place.
- The insert against the real `cards` table.
