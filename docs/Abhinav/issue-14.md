# Issue #14: Dictate bulk roster and Content Studio voice cloning

- Issue: [#14](https://github.com/TheVicky1/PRAMAAN/issues/14)
- PR: #44
- Assignee: Abhinav Singh (`@OfficialAbhinavSingh`)
- Status: built on `feat/dictate-roster-voice-clone`. Run live on 26 Dec 2026 against the real Sarvam API and a local PostgreSQL (see section 4). The changes from the second review (27 Dec) are covered by mocked tests only; the live run was not repeated.
- Not finished here: playing the cloned voice on the verify page. The audio route exists (#61) but uses Bulbul until `/api/voice-clone` checks who is calling, so that part of #14 stays open.
- Depends on: PR [#41](https://github.com/TheVicky1/PRAMAAN/pull/41) (`fix/sarvam-wrappers`). This branch is rebased on it and needs its `sarvamFetchJson` change for empty response bodies. Merge #41 first.

## 1. What Was Solved

Two backend routes and the Sarvam wrappers they need. There is no UI in this change.

- `POST /api/dictate-roster`: an organiser speaks a list ("add twelve mentors: ...") and gets back a draft roster to review. Nothing is written to the database.
- `POST /api/voice-clone`: a consented voice sample is saved as a cloned voice at Sarvam and its id is stored in `cards.cloned_voice_id`.
- `src/lib/sarvam/dictate.ts` and `src/lib/sarvam/voices.ts`: new wrappers for Dictate and the voices API.

## 2. Approach & How It Was Solved

### Files

| File | Purpose |
| :--- | :--- |
| `src/lib/sarvam/dictate.ts` | `dictateClip`: `POST /v2/dictate`. Maps Odia `od-IN` to `or-IN`. Returns raw `transcript` and cleaned `text`. |
| `src/lib/sarvam/voices.ts` | `createVoice` (`POST /voices/create`), `speakWithClonedVoice` (`POST /voices/clone`), `deleteVoice` (`DELETE /voices/delete/{id}`), `SarvamVoiceError` with the Sarvam error code and message. |
| `src/lib/roster/name-preservation.ts` | The name check. Pure functions, no network. |
| `src/lib/roster/dictate-roster.ts` | Pipeline: Dictate, then 105B, then the name check. Dependencies are passed in. |
| `src/lib/voice/clone-voice.ts` | Pipeline: read card, create voice, store id, clean up on failure. Dependencies are passed in. |
| `src/app/api/dictate-roster/route.ts` | Thin handler: session, rate limit, input checks, event ownership, error mapping. |
| `src/app/api/voice-clone/route.ts` | Thin handler: consent, input checks, rate limit, error mapping. |
| `src/lib/intake/guards.ts` | Shared upload and rate limit guards. Same file as on the other intake branches, byte for byte. |
| `tests/intake-guards.test.ts` | Shared tests for the guards (8 tests). Same file as on the other intake branches. |
| `.env.example` | Adds the optional `PRAMAAN_PROXY_HOPS` (how many proxies append to `x-forwarded-for`). Same block as on the other intake branches. |
| `src/lib/intake/content-length.ts` | `contentLengthProblem`: the size check that runs before the body is read. |
| `tests/issue-14-*.test.ts` | 72 tests: wrappers (13), name check and roster building (24), both routes (35). |

Both new wrappers are imported by path. `src/lib/sarvam/index.ts` and the existing wrappers are unchanged.

### POST /api/dictate-roster

Request: multipart with `audio` (max 5 MB), `eventId` (uuid), `languageCode` (one of the ten app languages, `en-IN`, or `auto`).

Steps:

1. `getAuthenticatedOrganiser()`. No session gives 401.
2. Rate limit: 10 calls per minute per organiser.
3. `Content-Length` check (411 when missing or not a number, 413 when too large), then the form is read.
4. Input checks, then `SELECT organiser_id, theme_config FROM events WHERE id = $1`. Missing event gives 404. Another organiser's event also gives 404 with the same body, as `cards/[cardId]` does, so event ids cannot be probed.
5. `dictateClip` returns the raw `transcript` and the cleaned `text`.
6. `chatComplete` (105B, temperature 0) gets the cleaned text and is told to return `{"rows":[{"fullNameEn","role","fields"}]}` and to copy names letter for letter. The event's template fields are the only keys it may use in `fields`.
7. Rows are read one at a time. A row with no usable name is dropped and counted in `droppedRows`; the other rows are kept. Then the name check runs on all rows together.
8. The model's output is cut down: `fields` keeps only keys from the event's field list (case ignored, stored under the event's spelling), each value and `role` is capped at 200 characters, and at most 100 rows are returned.

Response 200:

```json
{
  "rows": [
    {
      "fullNameEn": "Dnyaneshwar Patil",
      "role": "Mentor",
      "fields": { "college": "COEP" },
      "needsReview": true,
      "reviewReasons": ["The cleaned text changed \"Dnyaneshwar Patil\" to \"Gyaneshwar Patil\". Kept the raw spelling \"Dnyaneshwar Patil\"."]
    }
  ],
  "droppedRows": 0,
  "transcript": "raw speech recognition text",
  "cleanedText": "text after Dictate cleanup"
}
```

### The name check

The raw transcript is the reference, because Dictate never edits it. Case, Unicode form and whitespace are ignored when comparing. A name is capped at 200 characters before it is checked. A match may not cross `, . ; :`, a danda or a line break in the transcript, so two people separated by a comma cannot be read as one name.

For each name, in this order:

- The name is in the raw transcript: kept, no flag.
- Only the capitalisation differs and the raw word has capitals of its own (raw `DeSouza`, model `Desouza`): the raw casing is kept and the row is flagged. When the raw word is all lower case, as speech recognition often writes, the model's capitalisation is accepted without a flag.
- The same letters are split or merged differently (model `DeSouza`, raw `de souza`; model `Harpreetkaur`, raw `harpreet kaur`): the raw words are kept, all of them, and the row is flagged.
- The name is close to a run of the same number of raw words (each word at least 60 percent similar by edit distance): the raw spelling replaces it and the row is flagged. The reason says "The cleaned text changed ..." when the cleaned text holds the changed form, otherwise "The model changed ...". Words of four letters or fewer are never swapped this way: `Rao` is not turned into `Ram`.
- Nothing qualifies: the name stays exactly as the model wrote it and the row is flagged with "was not found in the raw transcript. Check it by hand." The reason never claims a change that was not made.

Then all rows are looked at together:

- A name made only of filler or role words (`Mentor`, `Add`) is flagged.
- The word just before and just after each name in the transcript is checked, unless punctuation separates it from the name. If that word belongs to another row's name, or no row accounts for it (not in any name, role or field value), the row is flagged: `The transcript has "ahluwalia" next to this name. Check the name is complete.` This catches a shortened name (`Harpreet Kaur` for `harpreet kaur ahluwalia`) and a name split into two rows.
- Words in `ROSTER_STOP_WORDS` (`and`, `from`, `add`, `mentors`, `judge`, `college` and so on, plus the event's field names) are ignored as neighbours. The list is one exported constant in `name-preservation.ts`. It is English with a few Hindi words.

Script rules:

- The name is in a native script: it goes to `fullNameNative`, `fullNameEn` is left empty, and the row is flagged.
- The transcript has no English letters but the model returned a name in English letters: `fullNameEn` is emptied and the row is flagged, because that spelling is the model's own. No model picks the English spelling of a name.

Apostrophes and hyphens inside a name are left as the model wrote them (`D'Souza`).

A transcript with no punctuation makes neighbouring names flag each other, because nothing shows where one name ends. That is intended: the organiser should look at those rows.

### POST /api/voice-clone

Request: multipart with `sample` (max 5 MB; WAV, MP3, FLAC, OPUS or AAC), `cardId` (uuid), `consent`.

Steps:

1. `Content-Length` check: 411 when missing or not a number, 413 when too large. Nothing is read from the body yet.
2. Rate limit: 10 calls per 10 minutes per address. The key is the route and the address our proxy added to `x-forwarded-for` (the rightmost entry, or further left when `PRAMAAN_PROXY_HOPS` is set). The first entry can be typed by the caller and the card id is chosen by the caller, so neither is part of the key.
3. The form is read. `consent` must be the literal string `"true"`. Anything else, or no field, gives 403 `CONSENT_REQUIRED`. This runs before the card id is validated, before the sample is looked at, and before any database or Sarvam call. A test asserts that `fetch` and `dbQuery` are never called on this path.
4. `cardId` check, then sample checks: present, size, type.
5. Read the card. Missing gives 404. Only `valid` and `pending` cards may take a voice: `revoked` gives 409 `CARD_REVOKED`, `flagged` and `expired` give 409 `CARD_NOT_ELIGIBLE`.
6. `createVoice` with name `pramaan-card-<cardId>` and the card's `language_code`.
7. One statement stores the new id and returns the id it replaced:

```sql
UPDATE cards c SET cloned_voice_id = $1
FROM (SELECT id, cloned_voice_id AS previous FROM cards
      WHERE id = $2 AND status IN ('valid', 'pending') FOR UPDATE) old
WHERE c.id = old.id
RETURNING old.previous
```

8. If a previous id comes back, that voice is deleted to free its slot. Because the row is locked, two overlapping requests for one card run this step one after the other, and the second one deletes the voice the first one stored. No voice is left behind.
9. If the update matches no row, the new voice is deleted and the card is read again: 404 when it is gone, 409 when it is no longer `valid` or `pending`.
10. If the update throws, the card is read again before anything is deleted. When it already points at the new voice (the reply was lost after the commit), the save counts as done. Otherwise, or when that read fails too, the new voice is deleted and the answer is 500 `SAVE_FAILED`.

Response 201: `{ "cardId": "...", "voiceCloned": true }`. The voice id is not returned to the caller.

### Consent is not stored yet

The `cards` table has no consent column, and this branch does not edit `schema.sql`. The consent is not written anywhere else as a workaround. Today the route enforces consent at request time only: there is no record afterwards that consent was given.

Proposed migration, for the owner of `src/lib/db/schema.sql`:

```sql
ALTER TABLE cards ADD COLUMN IF NOT EXISTS consent_voice_clone boolean NOT NULL DEFAULT false;
ALTER TABLE cards ADD COLUMN IF NOT EXISTS consent_voice_clone_at timestamptz;
```

Once it exists, the `SET` clause of the update in `clone-voice.ts` should become `SET cloned_voice_id = $1, consent_voice_clone = true, consent_voice_clone_at = now()`, and anything that speaks with a cloned voice should require `consent_voice_clone = true`.

### Known limitation: who may attach a voice

Participants have no login. Until a signed holder token exists (the same token proposed for the confirm step), anyone who knows a card id can call this route with `consent=true` and attach a voice to that card. Card ids are in QR links, so they are not secret. The rate limit slows abuse but does not stop it. This must be closed before the route is surfaced in the UI.

### Proposed contract additions (`src/types/pramaan.ts`, not edited here)

- `DictateRosterResponse` and `RosterDraftRow`, currently local types in `src/lib/roster/dictate-roster.ts`.
- `VoiceCloneResponse`: `{ cardId: string; voiceCloned: true }`.
- `CardRecord.consentVoiceClone: boolean` and `consentVoiceCloneAt: string | null`, with the migration above.

## 3. Fallbacks & Edge Cases Handled

Dictate roster:

| Case | Result |
| :--- | :--- |
| No session | 401 |
| Not multipart | 415 |
| `Content-Length` missing or not a number | 411 |
| Bad `eventId` or `languageCode`, no audio | 400 |
| Audio over 5 MB | 413 |
| Audio type not allowed | 415 |
| Event not found, or not the organiser's | 404, same body for both |
| Sarvam rejects the clip (400 or 413 from Dictate) | 400 `AUDIO_REJECTED`, message names the 30 second limit |
| Empty transcript (silence or noise) | 422 `EMPTY_TRANSCRIPT`, the model is not called |
| Model reply is not the JSON asked for | 502 `MODEL_OUTPUT_INVALID` |
| Other Sarvam failure / timeout | 502 / 504 |
| More than 10 calls a minute | 429 with `Retry-After` |

Other points: rows with an empty name are dropped, at most 100 rows are returned, `fields` keys outside the event's list are dropped, and when Dictate's finishing step degrades the cleaned text falls back to the raw transcript.

Voice clone:

| Case | Result |
| :--- | :--- |
| Not multipart | 415 |
| `Content-Length` missing or not a number | 411 |
| More than 10 calls in 10 minutes from one IP | 429 with `Retry-After` |
| Consent missing or not `"true"` | 403 `CONSENT_REQUIRED` |
| Bad `cardId`, no sample | 400 |
| Sample over 5 MB | 413 |
| Sample type not allowed (OGG and WebM included) | 415, message lists WAV, MP3, FLAC, OPUS, AAC and says WebM must be converted to WAV |
| Card not found | 404 |
| Card `revoked` / `flagged` or `expired` | 409 `CARD_REVOKED` / 409 `CARD_NOT_ELIGIBLE` |
| Sarvam 422 with code `VALIDATION_FAILED` (sample too short or noisy) | 422 `SAMPLE_REJECTED`: "The sample could not be used." plus Sarvam's `failure_reasons` only (at most 5, each capped at 200 characters). Sarvam's message and body are not passed on. |
| Any other Sarvam 422, or one whose body cannot be read | 502 |
| Sarvam key missing on the server | 503 `NOT_CONFIGURED` |
| Sarvam 403 `TIER_LIMIT_REACHED` | 503 `VOICE_LIMIT_REACHED`, plain message |
| Other Sarvam failure / timeout | 502 / 504 |
| DB update throws and the card does not point at the new voice | new voice is deleted, 500 `SAVE_FAILED` |
| DB update throws but the card already points at the new voice | 201, the voice is kept |
| Card revoked, flagged, expired or deleted between the read and the update | new voice is deleted, 409 or 404 |
| Two requests for one card at the same time | both succeed, the later voice stays on the card, the earlier one is deleted |

Other points:

- `createVoice` is never retried. A retry after a lost response could save the voice twice and use two of the 50 slots.
- `deleteVoice` is done on the API's 204 (no body) in one call, and treats 404 as done too.
- The model is asked a second time when its first reply is not usable JSON. In the live run two of the first three requests failed this way and passed when sent again.
- `name`, `full name` and `role` are never copied into `fields`, even when the event lists them, because a row has its own slots for them.
- Only a Sarvam 422 with code `VALIDATION_FAILED` is about the sample. Any other 422 means our request was wrong, so it is returned as 502.
- The first unusable model reply is logged with `console.warn` (failure kind and reply length only) before the second try. The number of dropped rows is logged the same way.
- Audio, transcripts and names are never logged. Only an error class name, or a voice id when cleanup fails, goes to the log.

Known limitations:

- A create call that times out after Sarvam saved the voice leaves a voice we cannot identify except by its `pramaan-card-<cardId>` name. We never learn its id, so it is not deleted and it uses one of the account's 50 slots. A cleanup job that lists voices with that name prefix and compares them with `cards.cloned_voice_id` would fix it.
- Whoever saves a dictated roster must re-check `fields` against the event. This route returns a draft and trusts nothing from the model beyond the limits above, but the draft passes through the browser before it is saved, so the save route has to validate keys and lengths again.
- The size check before the body is read relies on the declared `Content-Length`. The per-file 5 MB check after parsing still applies.
- The limiter keys on the proxy-added address. The right `PRAMAAN_PROXY_HOPS` for Render is not yet checked on the deployed service, and too small a value only makes people share an allowance. People on one venue network share an address anyway, so 10 samples per 10 minutes is a shared budget there. The limiter is in memory, so it is also per server instance.
- `languageCode: "auto"` for Dictate was not run live.
- The roster route has no overall time cap. Dictate can take up to 30 s per try and the model up to 20 s per try, each with one retry, and the model may be asked twice, so the worst case is about 2 minutes.
- Cloned-voice playback on the verify page is not wired here. The audio route exists (#61) but uses Bulbul until `/api/voice-clone` checks who is calling, so that part of #14 stays open.
- The stop list for the neighbour check is English with a few Hindi words. In other languages a connecting word next to a name can add a "check the name is complete" reason. Native-script rows are flagged anyway.
- Browser recordings are usually WebM, which the voices API does not list. The UI has to record or convert to WAV.
- Values in `fields` are written by the model and are not checked against the transcript. In the live run the same Hindi clip gave the college once in Devanagari and once translated to English. Only names are protected. The organiser has to read the fields.
- Speaking one short name with a cloned voice took about 4.2 s in the live run. The verify page should not make that call while the visitor waits: create the audio once and cache it, or fall back to Bulbul.
- When the model writes a name with different punctuation from the transcript (`D Souza` for `D'Souza`), the words are checked but the model's punctuation is kept.

Follow-ups outside this issue:

- Delete the voice when a card is revoked (`deleteVoice(card.cloned_voice_id)` in the card PATCH route, owned by a teammate).
- The verify-page audio route is built: `GET /api/verify/[cardId]/audio`, see `issue-12.md`. It speaks with Bulbul. Add the cloned voice there once `/api/voice-clone` needs proof from the holder.
- A Latin spelling for native-script names in the roster draft, offered as a suggestion the organiser confirms.

## 4. Verification & Proof

### Unit and route tests (mocked)

Wrapper and route tests replace global `fetch`. Route tests also replace `dbQuery` and `getAuthenticatedOrganiser`.

```
$ npm run lint
> eslint .
(no output, exit 0)

$ npm run typecheck
> tsc --noEmit
(no output, exit 0)

$ npm test
 ✓ tests/pramaan-contracts.test.ts (4 tests)
 ✓ tests/health.test.ts (3 tests)
 ✓ tests/issue-14-wrappers.test.ts (13 tests)
 ✓ tests/issue-11-mcp.test.ts (5 tests)
 ✓ tests/issue-14-name-preservation.test.ts (24 tests)
 ✓ tests/intake-guards.test.ts (8 tests)
 ✓ tests/issue-10-auth-events-cards.test.ts (11 tests)
 ✓ tests/sarvam-wrappers.test.ts (22 tests)
 ✓ tests/issue-14-routes.test.ts (35 tests)
 Test Files  9 passed (9)
      Tests  125 passed (125)

$ npm run build
 ✓ Compiled successfully
 ├ ƒ /api/dictate-roster
 └ ƒ /api/voice-clone
```

### Live run, 26 Dec 2026

This run was made before the second review. Three answers have changed since and were not re-run live: another organiser's event now gives 404 (403 below), the 422 text now starts "The sample could not be used." and leaves out Sarvam's own message, and a draft now carries `droppedRows`.

Setup: `next dev` on port 3423, the real Sarvam API, a local throwaway PostgreSQL with the schema applied. Two organisers were made through `POST /api/auth/register`. Events and cards were inserted with SQL. Requests were sent with curl. All audio was synthetic speech made with Bulbul (`bulbul:v4-flash`); no real person's voice was used. 34 Sarvam calls were made in total. All test rows and all voices were deleted afterwards.

#### Dictate roster

Each clip dictates "add three mentors" with three names and colleges. The event's fields were `name, college, role`.

| Clip | Length | Result | Time |
| :--- | :--- | :--- | :--- |
| Hindi, `hi-IN` | 10.9 s | 200, 3 rows | 1.35 s, 1.17 s on a second run |
| Tamil, `ta-IN` | 12.0 s | first try 502 `MODEL_OUTPUT_INVALID`, second try 200, 3 rows | 0.92 s, 1.40 s |
| Odia, `od-IN` (sent to Dictate as `or-IN`) | 8.9 s | first try 502 `MODEL_OUTPUT_INVALID`, second try 200, 3 rows | 0.84 s, 0.86 s |

The time is for the whole route: Dictate plus 105B.

Hindi, trimmed:

```
transcript:  तीन मेंटर जोड़ो: ज्ञानेश्वर पाटिल, सी.ओ.ई.बी. कॉलेज से, शुभ्रज्योति चट्टोपाध्याय, जादवपुर विश्वविद्यालय से और हरप्रीत कौर अहलूवालिया, थापर कॉलेज से।
cleanedText: (same as the transcript)
rows:
  fullNameNative ज्ञानेश्वर पाटिल          role Mentor  college C.O.E.B. College     needsReview true
  fullNameNative शुभ्रज्योति चट्टोपाध्याय     role Mentor  college Jadavpur University  needsReview true
  fullNameNative हरप्रीत कौर अहलूवालिया     role Mentor  college Thapar College       needsReview true
```

Tamil, trimmed:

```
transcript:  மூன்று வழிகாட்டிகளைச் சேர்க்கவும். தேன்மொழி செல்வராஜ், அண்ணா பல்கலைக்கழகத்திலிருந்து, அறிவழகன் முத்துசாமி, லயோலா கல்லூரியிலிருந்து, யாழினி பழனிசாமி, பிஎஸ்ஜி கல்லூரியிலிருந்து.
cleanedText: (same as the transcript)
rows:
  fullNameNative தேன்மொழி செல்வராஜ்     role Mentor  college அண்ணா பல்கலைக்கழகம்  needsReview true
  fullNameNative அறிவழகன் முத்துசாமி    role Mentor  college லயோலா கல்லூரி        needsReview true
  fullNameNative யாழினி பழனிசாமி       role Mentor  college பிஎஸ்ஜி கல்லூரி       needsReview true
```

Odia, trimmed:

```
transcript:  3 ଜଣ ମେଣ୍ଟର ଯୋଡ଼ନ୍ତୁ: ଶୁଭଶ୍ରୀ ମହାପାତ୍ର ଉତ୍କଳ ବିଶ୍ୱବିଦ୍ୟାଳୟରୁ, ବିଶ୍ୱଜିତ ପଟ୍ଟନାୟକ ରେଭେନ୍ସା କଲେଜରୁ ଏବଂ ଜ୍ୟୋତିର୍ମୟୀ ଦାସ କିଟ୍ କଲେଜରୁ।
cleanedText: (same as the transcript)
rows:
  fullNameNative ଶୁଭଶ୍ରୀ ମହାପାତ୍ର      role Mentor  college ଉତ୍କଳ ବିଶ୍ୱବିଦ୍ୟାଳୟ  needsReview true
  fullNameNative ବିଶ୍ୱଜିତ ପଟ୍ଟନାୟକ     role Mentor  college ରେଭେନ୍ସା କଲେଜ       needsReview true
  fullNameNative ଜ୍ୟୋତିର୍ମୟୀ ଦାସ       role Mentor  college କିଟ୍ କଲେଜ           needsReview true
```

What this shows:

- All nine rows were flagged, each with the one reason "The name was heard in native script. Type the English spelling." `fullNameEn` was empty on every row. No row was flagged for a changed name: the model copied all nine names letter for letter from the transcript.
- With the `light` preset the cleaned text was the same as the raw transcript on all three clips, so the "cleaned text changed a name" path did not fire live. It is covered by unit tests only.
- Speech recognition itself wrote a few words differently from the text the clips were made from (Hindi पाटील as पाटिल, Odia ସୁଭଶ୍ରୀ as ଶୁଭଶ୍ରୀ and ଦାଶ as ଦାସ, COEP as सी.ओ.ई.बी.). The check cannot see that, because the raw transcript is its reference. This is why every row goes to the organiser as a draft.
- The Dictate response matched the wrapper: `transcript`, `text`, `language_code`, `corrections: []`, `degraded: null`, model `dictate-v1-2026-11-11`.

Refusals, all as expected:

| Request | Result |
| :--- | :--- |
| No session cookie | 401 `Unauthorized` |
| Another organiser's event | 403 (404 since the second review) |
| Unknown event id | 404 |
| Chunked upload with no `Content-Length` | 411 |
| JSON body | 415 |
| Audio part typed `application/pdf` | 415 |

#### Voice clone

| Request | Result | Time |
| :--- | :--- | :--- |
| No `consent`, `consent=false`, `consent=TRUE` | 403 `CONSENT_REQUIRED` | under 0.2 s |
| Consent, 13.1 s Hindi WAV, Hindi card | 201, `cards.cloned_voice_id` set to `svc-830db1fe...` | 3.65 s |
| Same card again | 201, card now `svc-18b30fce...`; `GET /voices/svc-830db1fe...` then answered 404 | 2.06 s |
| 4 s clip | 422 `SAMPLE_REJECTED`: "Audio validation failed. Recording is too short. Please record at least 5 seconds of speech. Total speech duration is too short. Please speak for at least 4 seconds." Card unchanged. | 0.90 s |
| WebM sample | 415 with the accepted types and the WebM note | |
| Unknown card id | 404 `CARD_NOT_FOUND` | |
| Revoked card | 409 `CARD_REVOKED` | |
| Consent, 8.9 s Odia WAV, Odia card (`language=od-IN`) | 201, card set to `svc-4ddad06b...` | 2.47 s |

No Sarvam call without consent: for this check the server was started with `SARVAM_API_BASE_URL` pointing at a local recorder. Three requests without valid consent left the recorder's log empty. A fourth request with `consent=true` then logged `POST /voices/create`, which shows the recorder would have seen a call.

`speakWithClonedVoice` was called once with the second voice and the text ज्ञानेश्वर पाटील: 4.17 s, a valid WAV (PCM 16 bit, 22,050 Hz, mono, 1.47 s).

Voices created and removed:

| Voice | Created by | Removed by | Check |
| :--- | :--- | :--- | :--- |
| `svc-830db1fe-6266-48d9-b36e-e9f14ba6e680` | first clone, Hindi card | the route, on the second clone | `GET` gave 404 |
| `svc-18b30fce-2fe2-47c0-9be3-ef2fb2c3a6da` | second clone, Hindi card | `DELETE /voices/delete/{id}` | 204, no body |
| `svc-4ddad06b-16de-4c99-a005-34f4bc3a5e98` | Odia card | `DELETE /voices/delete/{id}` | 204, no body |

Afterwards `GET /voices` returned `{"status":"success","data":{"voices":[],"total":0}}`.

#### What the live run changed in the code

- Two of the first three dictate requests came back 502 because the model reply was not usable JSON. The same clips passed when sent again, and the same prompt sent directly returned valid JSON, so the cause was not found. The pipeline now asks the model a second time, and the route logs the kind of failure and the reply length (never the reply).
- The model copied the person's name into `fields.name`. `name`, `full name` and `role` are now kept out of `fields` and out of the prompt's key list.
- `dictateClip`, `createVoice` and `speakWithClonedVoice` crashed on an empty success body, which the client from #41 now returns as `undefined`. They are guarded.
- `deleteVoice` needed no change once #41 was in. A test now pins the 204 case to one call.

#### Still not verified

- Why the model reply was unusable on the first Tamil and Odia requests. It was not reproduced after logging was added.
- The "cleaned text changed a name" and "model changed a name" paths on real audio. They did not occur in three clips.
- Latin-script or code-mixed dictation (an organiser speaking English with Indian names). Only native-script clips were run.
- Real microphone recordings: noise, phone codecs, and a real 5 MB or 30 s clip. Dictate's own 400 for a clip over 30 s was not triggered.
- Two voice clone requests for one card at the same moment through the route. The swap SQL was run by hand with two overlapping sessions and behaved correctly, and the route was run twice in a row, but not in parallel.
- 403 `TIER_LIMIT_REACHED` (it needs 50 saved voices) and the cleanup after a failed database update. Both are covered by mocked tests only.
- The route's own delete of the replaced voice was confirmed by the voice being gone, not by seeing its 204.
- Everything changed in the second review: the stricter name check, the new card state rules, the re-read after a failed update, and the rate-limit key. Mocked tests only.
- Whether a cloned voice made from a synthetic sample tells us anything about quality with a real voice. Sound quality was not judged.
