# Issue #13: Document intake with Prism cross-check and Token Factory second opinion

- Issue: [#13](https://github.com/TheVicky1/PRAMAAN/issues/13)
- PR: #TBD
- Assignee: Abhinav Singh (`@OfficialAbhinavSingh`)
- Status: built, unit tested, and run live on 26 Dec 2026 against the real Sarvam API and a local Postgres.
- Depends on: PR #41 (`fix/sarvam-wrappers`). This branch is rebased on it and needs it merged first.

## 1. What Was Solved

`POST /api/doc-intake` takes an admission letter or form (PDF, PNG or JPEG, up to 5 MB), reads the card fields from it, checks the result, and saves a card as `pending` or `flagged`.

The checks:

1. Prism compares the name the holder spoke with the name on the document (only when a `spokenDraft` is sent). A spelling floor backs it up.
2. A second open model from Token Factory reads the same text. Any value it reads differently from 105B becomes a flag reason.
3. Every field the event asks for must be present.
4. A native-script name sent by the client is checked against the document or a machine transliteration.

A card with one or more flag reasons is saved as `flagged`, so an organiser looks at it. A card with none is saved as `pending`.

## 2. Files

| File | Purpose |
| :--- | :--- |
| `src/app/api/doc-intake/route.ts` | Thin handler: guards, form parsing, status codes |
| `src/lib/intake/doc-intake.ts` | The pipeline, `saveCard`, `releaseUpload` |
| `src/lib/intake/doc-fields.ts` | Pure helpers: tolerant JSON parsing, name handling, comparison, flag reasons, status |
| `src/lib/intake/guards.ts` | Shared size and rate limit guards (same file as the other intake branches) |
| `src/lib/sarvam/token-factory.ts` | New wrapper for the second model |
| `tests/issue-13-doc-fields.test.ts` | 15 unit tests |
| `tests/issue-13-doc-intake-route.test.ts` | 38 route and pipeline tests |
| `.env.example` | Adds `SARVAM_SECOND_MODEL` |

## 3. Approach & How It Was Solved

Request: multipart form with `document` (file), `eventId` (uuid), `languageCode` (one of the 10 codes), and optional `spokenDraft` (JSON string: `fullNameEn`, `fullNameNative`, `fields`).

Response: `201` with exactly `DocIntakeResponse`. Errors are `ApiErrorResponse` with a `code`.

Steps, in order:

1. Guards, before the body is read: a missing or non-numeric Content-Length gives 411, one over the limit gives 413, then the rate limit of 20 uploads per minute per IP (429 with `Retry-After`). The key is the route and the IP only, so a client cannot get a fresh allowance by changing `eventId`. After the form is read: file size (413), type (415), form fields (400). The first bytes must match the declared type (415).
2. Load the event's `theme_config.fields`. 404 if the event does not exist. `name` is dropped from the list because the name travels as `fullNameEn`.
3. `extractDocument` in page text mode, with the participant's `languageCode`. The upload is wiped right after this call returns or throws.
4. 105B (`chatComplete`) turns the text into `{fullNameEn, fullNameNative, fields}`. The parser accepts code fences and prose around the JSON, keeps only the event's fields, and caps each value at 200 characters.
5. In parallel: `verifyMatchWithPrism` (only when both a spoken name and a document name exist) and the Token Factory model with the same prompt. The spoken name comes from the client, so quotes, control characters and line breaks are removed and it is capped at 120 characters first.
6. Spelling floor. Prism alone cannot clear a name. If the edit-distance similarity of the two names (lowercase, letters only) is below 0.5, an `auto_match` is treated as needs review and the card is flagged. "Karthik" vs "Kartik" scores 0.86 and passes. "Karthik" vs "Suresh" does not.
7. Names. The holder's spoken name is kept when there is one. The document name is never swapped in silently; a difference only adds a flag reason. With no spoken draft, the document name is used.
8. Native name, see below.
9. `saveCard` inserts into `cards` with `prism_confidence` and `flag_reasons`.

### Why page text mode and not field mode

`extractDocument` can also take `fieldNames` and return the fields in one Document AI job. That would save the 105B call. This route does not use it, for one reason: the second opinion must be a second independent reading. In field mode the only text left to give the two language models is Document AI's own answer, so they would be checking a list against itself.

So each stage has one job:

- Document AI reads the page (OCR). One job, one page.
- 105B picks the fields out of that text.
- The Token Factory model picks the fields out of the same text on its own.

The two language-model readings are compared. Both rest on the same OCR text, so an OCR misread would not be caught by this check. Running a second Document AI job in field mode as a third reading would catch some of those, at double the page cost. That is left out for now.

### Native-script name

The native name is never taken from the client unchecked. The reference it is checked against is chosen like this:

1. If the document prints the name in native script, and the document is about the same person (no spoken name, or the name check passed), the printed spelling is the reference. No transliteration call is made.
2. Otherwise the server transliterates the English name it kept.

If the client sent a native name, it is kept because it is the holder's version, but the card is flagged unless it equals the reference after trimming and Unicode NFC normalisation. If the client sent none, the reference is used.

Machine transliteration gets names wrong. Live, `transliterateName` turned "Subhashree Panda" into "ସୁଭାଷ୍ରୀ ପାଣ୍ଡେ" (a different surname) while the letter prints "ସୁଭଶ୍ରୀ ପଣ୍ଡା". So a flag against a transliteration does not mean the participant is wrong. The reason text says so: `... differs from the machine transliteration "Y". Either one may be wrong, please check the spelling`. Expect these flags for correct names whenever the document has no native spelling.

If the document prints only a native name, the English name is machine-made from it and the card is flagged with that fact.

### Flag reasons

Plain sentences for the organiser queue, for example:

- `Prism confidence 0.02: spoken "Rohit Verma" vs document "Ananya Tripathi"`
- `Prism confidence 0.95, but spoken "Suresh Kumar" and document "Kartik Rao" are spelled too differently to accept without review`
- `Name check could not run: spoken "X" and document "Y" were not compared`
- `Second model read college as "IIT Bombay", first model read "IIT Madras"`
- `Second model check could not run, fields were read by one model only`
- `Spoken college "IIT Bombay" differs from document "IIT Madras"`
- `Missing required field: role`
- `Native name "X" was supplied by the participant and differs from "Y" printed on the document`

Two readings count as the same when they match after removing case, whitespace and punctuation. `prismConfidence` is Prism's own number. It is `null` when Prism was skipped or failed; the route never makes one up.

Token Factory: `POST /v2/chat/completions` with the model id from `SARVAM_SECOND_MODEL` (default `gemma4`), `reasoning_effort: "low"`, `max_tokens: 2048`, 30 s timeout, no retry.

### Document retention

Our side: the upload is read into memory once. It is never written to disk, never stored in the database, and never logged. `releaseUpload` overwrites the buffer with zeros and drops the reference. It runs in a `finally` right after extraction, again in a `finally` around the whole pipeline, and again in the route. No temp file is used. We delete our copy at once.

The extracted full text is also not stored, logged or returned. Only the capped field values reach the card.

Sarvam's side: Sarvam keeps Document AI job data for 8 days. Its job results include a signed link to the uploaded file. The wrapper does not return that link and this route never sees it, but the copy exists on Sarvam's side for those 8 days. So the honest wording for users is "we do not keep your document", not "zero retention".

### If the confirm flow on #12 is accepted

This route saves a card at intake. The voice route does not. If the draft token and confirm route proposed on #12 go in, this route should return a draft and a token instead of saving, so both paths save in one place after the holder confirms. The save is isolated in `saveCard` in `src/lib/intake/doc-intake.ts`, so that change stays in one function and the response type.

## 4. Fallbacks & Edge Cases Handled

| Case | Result |
| :--- | :--- |
| Content-Length missing or not a number | 411, body not read |
| File over 5 MB, or Content-Length over the limit | 413 |
| Type other than PDF, PNG, JPEG, or bytes that do not match the type | 415 |
| Bad `languageCode`, `eventId`, `spokenDraft`, or no file | 400 |
| Unknown event | 404, no Sarvam call |
| More than 20 uploads a minute from one IP, any event | 429 with `Retry-After`, form not read |
| Document AI fails | 502, nothing saved |
| Document AI or 105B times out | 504, nothing saved |
| Document has no readable text | 422 `DOCUMENT_UNREADABLE` |
| 105B fails or returns no JSON | 502 `STRUCTURE_FAILED`, nothing saved |
| No name in the document and no spoken name | 422 `NAME_NOT_FOUND` |
| Prism fails or returns no number | Card saved as `flagged`, reason says the name check could not run, `prismConfidence` null |
| Prism says match but the spellings are far apart | Card `flagged`, both spellings in the reason |
| Second model fails, returns nothing, or returns no JSON | Card saved as `flagged`, reason says the second check could not run |
| A model puts the native spelling in the English slot, or both spellings in one slot | Sorted by script; native script never lands in `fullNameEn` |
| Document prints a native name only | English name machine-made from it, card `flagged` |
| Client native name differs from the reference | Client version kept, card `flagged` |
| Transliteration fails | Client native name if sent, else the English name; card `flagged` |
| Spoken name sent but no English-letter name found in the document | Spoken name kept, card `flagged`, Prism not called |
| Spoken draft has field keys the event does not ask for | Dropped, never stored |
| Database insert fails or any unexpected error | 500 with a fixed message. The server logs `doc-intake failed` and the error class name only |

The holder's file name is not sent to Sarvam. A fixed name such as `document.pdf` is used.

The rate limiter is in memory, so it counts per server instance. Requests with no `x-forwarded-for` share one bucket.

## 5. Downstream Usage Notes

- Frontend: send `multipart/form-data`. On 201, show `flagReasons` only to organisers. `extractedFields` is what the document said; the saved card fields prefer the holder's spoken values where both exist.
- Organiser queue: flagged cards show up in `GET /api/cards?status=flagged` with `flagReasons` ready to display.
- Merge note: `.env.example` is also appended to on `feat/voice-intake`. Whichever branch merges second must rebase and keep both blocks.
- Proposed contract change (not made here): none needed for this route. If #12's confirm flow is accepted, `DocIntakeResponse` would need a draft token in place of `cardId`.

## 6. Verification & Proof

### Local checks

- `npm run lint`: passed, no errors
- `npm run typecheck`: passed
- `npm test`: 7 files, 93 tests passed (53 for this issue: 15 in `issue-13-doc-fields`, 38 in `issue-13-doc-intake-route`)
- `npm run build`: passed, `/api/doc-intake` listed as a dynamic route

In the unit tests `@/lib/sarvam` is module-mocked, the Token Factory wrapper runs against a mocked `fetch`, and `dbQuery` is a spy.

Retention tests: the upload is zeroed and dropped when extraction throws and when the event lookup throws; it is already zeroed by the time 105B is called; the SQL insert parameters and the response contain no buffer, no file bytes (raw or base64) and no extracted text. Removing the two lines in `releaseUpload` makes three of these tests fail.

### Live run, 26 Dec 2026

Setup: `next dev` on port 3422, the real Sarvam API, a local throwaway Postgres with the project schema, one event with fields `["name", "college", "roll_number"]`. Requests sent with curl.

Documents: four one-page letters, all marked "sample document, not real", with made-up people. One English letter, and Hindi, Tamil and Odia letters that print each label and the name in native script and in English. One PDF made from the Tamil letter.

Every run returned college "Institute of Technology, Sample Campus" and the right roll number in `extractedFields`. The stored row matched the response in every run.

| Run | Document, language | Spoken draft | HTTP | Card | Name stored (English / native) | Prism | Flag reasons | Time |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| a | English PNG, `hi-IN` | none | 201 | pending | Karthik Subramanian / कार्तिक सुब्रमण्यन (transliterated) | null | none | 5.9 s |
| a | Hindi PNG, `hi-IN` | none | 201 | pending | Ananya Tripathi / अनन्या त्रिपाठी | null | none | 4.3 s |
| a | Tamil PNG, `ta-IN` | none | 201 | pending | Tamilselvan Murugesan / தமிழ்செல்வன் முருகேசன் | null | none | 7.7 s |
| a | Odia PNG, `od-IN` | none | 201 | pending | Subhashree Panda / ସୁଭଶ୍ରୀ ପଣ୍ଡା | null | none | 6.0 s |
| b | Hindi PNG | same name, same native | 201 | pending | Ananya Tripathi / अनन्या त्रिपाठी | 0.976 | none | 5.5 s |
| b | Tamil PNG | same name, same native, college | 201 | pending | Tamilselvan Murugesan / தமிழ்செல்வன் முருகேசன் | 0.973 | none | 4.3 s |
| b | Odia PNG | same name, same native | 201 | pending | Subhashree Panda / ସୁଭଶ୍ରୀ ପଣ୍ଡା | 0.972 | none | 5.4 s |
| c | English PNG, `ta-IN` | "Kartik Subramaniam" (document: "Karthik Subramanian") | 201 | pending | Kartik Subramaniam / கார்த்திக் சுப்ரமணியம் | 0.951 | none | 6.0 s |
| d | Hindi PNG | "Rohit Verma" / रोहित वर्मा | 201 | flagged | Rohit Verma / रोहित वर्मा | 0.023 | `Prism confidence 0.02: spoken "Rohit Verma" vs document "Ananya Tripathi"` | 5.0 s |
| e | Tamil PDF, `ta-IN` | none | 201 | pending | Tamilselvan Murugesan / தமிழ்செல்வன் முருகேசன் | null | none | 4.7 s |

The Tamil and Odia rows under (a) are the results after the two fixes below.

Refusals, none of which reached Sarvam:

| Request | HTTP | Code |
| :--- | :--- | :--- |
| Chunked body with no Content-Length | 411 | `LENGTH_REQUIRED` |
| 6 MB file | 413 | `FILE_TOO_LARGE` |
| Text file named `.png`, sent as `image/png` | 415 | `UNSUPPORTED_TYPE` |
| PNG sent as `image/tiff` | 415 | `UNSUPPORTED_TYPE` |
| Unknown event id | 404 | `EVENT_NOT_FOUND` |
| `languageCode=fr-FR` | 400 | `BAD_LANGUAGE` |

Timings: a full upload took 4.3 to 7.7 s, mostly the Document AI job. Refusals took about 10 ms, the 404 about 25 ms.

What the database held afterwards: 13 card rows, the largest 1,095 bytes as JSON. The `cards` table has no binary column. A search of every stored row for letter text that is not a card field ("Provisional", "sample document", "Date of issue", "Programme", "B.Tech", "12 July", the native-script headings) and for PNG and PDF markers, raw and base64, found nothing. The dev server log held only the request lines.

Cost of the live run: 13 Document AI pages and about 51 Sarvam calls (one Document AI job counted as one call).

All test rows (organiser, event, cards) were deleted after the run.

### What broke live and how it was fixed

1. Tamil letter, first run: 105B put the Tamil spelling in `fullNameEn`, and on a second run put both spellings in one slot ("தமிழ்செல்வன் முருகேசன் / Tamilselvan Murugesan"). The second model read it correctly, so the card was flagged rather than silently wrong, which is the check doing its job. Fix: the prompt now asks for the Latin and the native spelling separately, and the parser sorts name pieces by script, so native script cannot end up in `fullNameEn`.
2. Odia letter, first run: the card was `pending` with the native name "ସୁଭାଷ୍ରୀ ପାଣ୍ଡେ", a wrong surname made by transliteration, while the letter prints "ସୁଭଶ୍ରୀ ପଣ୍ଡା". Fix: the native spelling printed on the document is now used when there is one.

Both fixes have tests that failed first.

### Per language

- English: read correctly, also when the language hint was `hi-IN` or `ta-IN`.
- Hindi: read correctly, name in both scripts.
- Tamil: OCR was correct; 105B needed the two fixes above to place the name. PNG and PDF gave the same result.
- Odia (`od-IN`): read correctly, name in both scripts after fix 2.

### Not verified

- The other seven languages: Telugu, Kannada, Malayalam, Bengali, Marathi, Gujarati and Punjabi. Only Hindi, Tamil and Odia were run.
- Scans, phone photos, handwriting, stamps, multi-page PDFs and JPEG files. All samples were clean rendered text on one page.
- A document that prints the name in native script only. The path is unit tested, not run live.
- The Prism middle band (0.40 to 0.79) on real names. Live values were 0.95 to 0.98 for the same person and 0.02 for a different one, so the needs-review band was only exercised with mocks.
- Live failures: Document AI timeout, Prism down, second model down. These are covered with mocks only.
- The 429 path and the rate limiter behind Render's proxy, and whether Render always sends Content-Length through.
- A different `SARVAM_SECOND_MODEL`. Only `gemma4` was run.
- The Render Postgres. The run used a local Postgres with the same schema.
