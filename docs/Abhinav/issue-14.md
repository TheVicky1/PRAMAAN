# Issue #14: Dictate bulk roster and Content Studio voice cloning

- Issue: [#14](https://github.com/TheVicky1/PRAMAAN/issues/14)
- PR: #TBD
- Assignee: Abhinav Singh (`@OfficialAbhinavSingh`)
- Status: built on `feat/dictate-roster-voice-clone`, tested with mocks only, not yet run against the live Sarvam API or a real database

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
| `src/lib/intake/content-length.ts` | `contentLengthProblem`: the size check that runs before the body is read. |
| `tests/issue-14-*.test.ts` | 50 tests: wrappers, name check, both routes. |

Both new wrappers are imported by path. `src/lib/sarvam/index.ts` and the existing wrappers are unchanged.

### POST /api/dictate-roster

Request: multipart with `audio` (max 5 MB), `eventId` (uuid), `languageCode` (one of the ten app languages, `en-IN`, or `auto`).

Steps:

1. `getAuthenticatedOrganiser()`. No session gives 401.
2. Rate limit: 10 calls per minute per organiser.
3. `Content-Length` check (411 when missing or not a number, 413 when too large), then the form is read.
4. Input checks, then `SELECT organiser_id, theme_config FROM events WHERE id = $1`. Missing event gives 404. Another organiser's event gives 403.
5. `dictateClip` returns the raw `transcript` and the cleaned `text`.
6. `chatComplete` (105B, temperature 0) gets the cleaned text and is told to return `{"rows":[{"fullNameEn","role","fields"}]}` and to copy names letter for letter. The event's template fields are the only keys it may use in `fields`.
7. The name check runs on every row.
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
  "transcript": "raw speech recognition text",
  "cleanedText": "text after Dictate cleanup"
}
```

### The name check

The raw transcript is the reference, because Dictate never edits it. Case, Unicode form and whitespace are ignored when comparing.

- The name is in the raw transcript: kept, no flag.
- Only the capitalisation differs and the raw word has capitals of its own (raw `DeSouza`, model `Desouza`): the raw casing is kept and the row is flagged. When the raw word is all lower case, as speech recognition often writes, the model's capitalisation is accepted without a flag.
- The name is not in the raw transcript but is close to a run of raw words (each word at least 60 percent similar by edit distance): the raw spelling replaces it and the row gets `needsReview: true`. The reason says "The cleaned text changed ..." when the cleaned text holds the changed form, otherwise "The model changed ...".
- The name is not traceable at all: kept as the model wrote it and flagged, so a person checks it.
- The name is in a native script: it goes to `fullNameNative`, `fullNameEn` is left empty, and the row is flagged. No model picks the English spelling of a name on its own.

The letters always come from the raw transcript. Capitalisation is taken from the model only for raw words that are all lower case (raw `dnyaneshwar` is shown as `Dnyaneshwar`). Apostrophes and hyphens inside a name are left as the model wrote them (`D'Souza`).

### POST /api/voice-clone

Request: multipart with `sample` (max 5 MB; WAV, MP3, FLAC, OPUS or AAC), `cardId` (uuid), `consent`.

Steps:

1. `Content-Length` check: 411 when missing or not a number, 413 when too large. Nothing is read from the body yet.
2. Rate limit: 10 calls per 10 minutes per IP. The key is the route and the caller's address only. The card id is chosen by the caller, so it is not part of the key.
3. The form is read. `consent` must be the literal string `"true"`. Anything else, or no field, gives 403 `CONSENT_REQUIRED`. This runs before the card id is validated, before the sample is looked at, and before any database or Sarvam call. A test asserts that `fetch` and `dbQuery` are never called on this path.
4. `cardId` check, then sample checks: present, size, type.
5. Read the card. Missing gives 404. `revoked` gives 409.
6. `createVoice` with name `pramaan-card-<cardId>` and the card's `language_code`.
7. One statement stores the new id and returns the id it replaced:

```sql
UPDATE cards c SET cloned_voice_id = $1
FROM (SELECT id, cloned_voice_id AS previous FROM cards
      WHERE id = $2 AND status <> 'revoked' FOR UPDATE) old
WHERE c.id = old.id
RETURNING old.previous
```

8. If a previous id comes back, that voice is deleted to free its slot. Because the row is locked, two overlapping requests for one card run this step one after the other, and the second one deletes the voice the first one stored. No voice is left behind.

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
| Event not found / not the organiser's | 404 / 403 |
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
| Card not found / revoked | 404 / 409 |
| Sarvam 422 (sample too short or noisy) | 422 `SAMPLE_REJECTED` with Sarvam's message and failure reasons |
| Sarvam 403 `TIER_LIMIT_REACHED` | 503 `VOICE_LIMIT_REACHED`, plain message |
| Other Sarvam failure / timeout | 502 / 504 |
| DB update throws, or the card was revoked in between | new voice is deleted, 500 `SAVE_FAILED` |
| Two requests for one card at the same time | both succeed, the later voice stays on the card, the earlier one is deleted |

Other points:

- `createVoice` is never retried. A retry after a lost response could save the voice twice and use two of the 50 slots.
- `deleteVoice` treats 404 as done.
- A Sarvam 422 with code `INVALID_REQUEST` means our request was wrong, not the sample, so it is returned as 502.
- Audio, transcripts and names are never logged. Only an error class name, or a voice id when cleanup fails, goes to the log.

Known limitations:

- A create call that times out after Sarvam saved the voice leaves a voice we cannot identify except by its `pramaan-card-<cardId>` name. We never learn its id, so it is not deleted and it uses one of the account's 50 slots. A cleanup job that lists voices with that name prefix and compares them with `cards.cloned_voice_id` would fix it.
- Whoever saves a dictated roster must re-check `fields` against the event. This route returns a draft and trusts nothing from the model beyond the limits above, but the draft passes through the browser before it is saved, so the save route has to validate keys and lengths again.
- The size check before the body is read relies on the declared `Content-Length`. The per-file 5 MB check after parsing still applies.
- The voice clone rate limit is per IP. People on one venue network share an address, so 10 samples per 10 minutes is a shared budget there. The limiter is in memory, so it is also per server instance.
- Browser recordings are usually WebM, which the voices API does not list. The UI has to record or convert to WAV.
- When the model writes a name with different punctuation from the transcript (`D Souza` for `D'Souza`), the words are checked but the model's punctuation is kept.

Follow-ups outside this issue:

- Delete the voice when a card is revoked (`deleteVoice(card.cloned_voice_id)` in the card PATCH route, owned by a teammate).
- The verify-page audio route that picks the cloned voice or Bulbul, proposed on #12. `speakWithClonedVoice` is ready for it.
- A Latin spelling for native-script names in the roster draft, offered as a suggestion the organiser confirms.

## 4. Verification & Proof

Everything is mocked. There is no `SARVAM_API_KEY` or `DATABASE_URL` on the build machine. Wrapper and route tests replace global `fetch`; route tests also replace `dbQuery` and `getAuthenticatedOrganiser`. Nothing here has been run against the real API.

Needs a live run:

- The `/v2/dictate` response shape and how often the `light` preset changes Indian names.
- Whether 105B copies names letter for letter when told to, and how many rows end up flagged on a real 30 second clip.
- `/voices/create`: the 201 body, the 422 and 403 error bodies, and whether Odia wants `od-IN` or `or-IN` in `language`.
- `DELETE /voices/delete/{id}`: whether it returns a JSON body. The shared client parses JSON, so an empty body would be retried once and then hit the 404 path.
- Whether 5 MB is enough for a 10 to 15 second WAV from a phone (it is at 16 bit mono up to 48 kHz).
- The swap statement in `clone-voice.ts` against a real PostgreSQL. The concurrency test uses a fake that models the row lock.

Local results:

```
$ npm run lint
> eslint .
(no output, exit 0)

$ npm run typecheck
> tsc --noEmit
(no output, exit 0)

$ npm test
 ✓ tests/pramaan-contracts.test.ts (4 tests)
 ✓ tests/issue-14-wrappers.test.ts (11 tests)
 ✓ tests/health.test.ts (3 tests)
 ✓ tests/issue-14-name-preservation.test.ts (14 tests)
 ✓ tests/issue-11-mcp.test.ts (5 tests)
 ✓ tests/issue-10-auth-events-cards.test.ts (11 tests)
 ✓ tests/sarvam-wrappers.test.ts (8 tests)
 ✓ tests/issue-14-routes.test.ts (25 tests)
 Test Files  8 passed (8)
      Tests  81 passed (81)

$ npm run build
 ✓ Compiled successfully
 ├ ƒ /api/dictate-roster
 └ ƒ /api/voice-clone
```
