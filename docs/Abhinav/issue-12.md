# Issue #12: Voice-to-Fields Intake and Read-Back Correction

- Issue: [#12](https://github.com/TheVicky1/PRAMAAN/issues/12)
- PR: #TBD
- Assignee: Abhinav Singh (`@OfficialAbhinavSingh`)
- Status: Built and unit tested with mocks. Not yet run against the live Sarvam API or a real database.

## 1. What Was Solved

A participant speaks for about 20 seconds in one of 10 languages. The server turns that into card fields in two scripts, reads them back, and lets the holder fix a field by voice.

- `POST /api/voice-intake` returns `VoiceIntakeResponse`.
- `POST /api/voice-correct` returns `VoiceCorrectResponse`.
- Both routes are public (participants do not log in), so both have a size cap, a type check and a rate limit.

## 2. Files

| File | Purpose |
| :--- | :--- |
| `src/lib/intake/guards.ts` | Shared size, type and rate-limit guards. Same file as on the other intake branches. |
| `src/lib/intake/voice-pipeline.ts` | Both pipelines, the pure helpers, and the one place that assembles responses. |
| `src/lib/intake/voice-http.ts` | Multipart parsing, guard order, and error to status mapping. |
| `src/app/api/voice-intake/route.ts` | Thin route for intake. |
| `src/app/api/voice-correct/route.ts` | Thin route for correction. Validates `cardDraft` with zod. |
| `tests/intake-guards.test.ts` | Tests for the shared guards. |
| `tests/issue-12-voice-units.test.ts` | Tests for the pure helpers. |
| `tests/issue-12-voice-routes.test.ts` | Route tests with Sarvam and the database mocked. |
| `.env.example` | Adds optional `PRAMAAN_TTS_SPEAKERS`. |

## 3. Approach and How It Was Solved

### Request format

Both routes take `multipart/form-data`.

| Field | Intake | Correct | Notes |
| :--- | :--- | :--- | :--- |
| `audio` | yes | yes | Max 5 MB. webm, ogg, opus, wav, mp3, m4a/mp4, aac, flac. |
| `eventId` | yes | yes | UUID. |
| `languageCode` | yes | yes | One of the 10 codes in `LanguageCode`. Odia is `od-IN`. |
| `cardDraft` | no | yes | JSON string of the `cardDraft` from intake. Its `languageCode` must equal the form's. |

```bash
curl -X POST http://localhost:3000/api/voice-intake \
  -F audio=@intro.webm -F eventId=<uuid> -F languageCode=hi-IN
```

### Intake steps

1. Guards, in this order: `Content-Length` present and numeric (411), declared body size (413), rate limit (429 with `Retry-After`), then the form is read: form shape, language, event id, file present, file size (413), file type (415). The first three run before the body is read. Nothing before this point calls Sarvam or the database.
2. Load the event. Required fields come from `events.theme_config.fields`. Unknown event gives 404.
3. `transcribeSpeech` in `codemix` mode. An empty transcript gives 422.
4. `structureFieldsFromSpeech` (Sarvam 105B). The server then keeps only the event's own fields and works out `missingFields` itself, so it does not depend on the model's list. A name is always required.
5. `transliterateName` from `en-IN` to the holder's language gives `fullNameNative`.
6. Read-back. An English template is split into a lead, one short sentence per field, and a closing line. Each piece is translated on its own with `translateText`, so every call stays under 900 characters (Mayura takes 1,000). The name is never sent to translation. It is placed between the translated parts afterwards, so no model can change it.
7. Pronunciation fixes. `pronunciation_fixes` is searched by `lower(original_name)` and `language_code` for the full name (either script) and for each word. A full-name fix replaces the whole name. A one-word fix (a surname, say) replaces that word. The respelling is used only in the text sent to TTS. `readBackText` and the card fields keep the real name.
8. `synthesizeSpeech` with a v4-flash speaker picked per language. Text is capped at 2,400 characters. If it is too long, the field part is shortened and the name and follow-up question are kept.
9. Captions. 105B writes one first-person line with no name and no hashtags. `translateText` makes the native version. The event hashtag and handles are added after translation, so they stay as typed. The name is left out of captions on purpose, so it cannot be altered there.
10. `assembleIntakeResponse` builds the response.

If fields are missing, `followUpQuestion` is the model's question, or a translated "Please tell me your ..." if the model gave none. It is also added to the end of the read-back.

### Correction steps

1. Same guards. `cardDraft` is validated with zod (bounded lengths, at most 12 fields).
2. Load the event. The draft comes from the client, so `sanitiseDraft` drops every field the event does not define and caps each value at 200 characters. Extra keys such as `status` never come back in the response.
3. Transcribe the correction (empty gives 422).
4. Ask 105B for `{"updates": {"<key>": "<value>"}}`. The system prompt lists only the event's field names. Client text (draft values, transcript) is only in the user message.
5. `parseFieldUpdates` keeps only `fullNameEn` (or a name key such as `name`) and the event's fields. Everything else is dropped, including `fullNameNative`.
6. Apply only those keys. The name changes, and is transliterated again, only when the new name differs from the current one after trimming.
7. Build the read-back again and return `VoiceCorrectResponse`.

If the model output has no JSON, cannot be parsed, or names no valid key, the draft is returned unchanged and the read-back asks the holder to say the correction again.

### Rate limits

In memory, per route and IP: 20 per minute for intake, 30 per minute for correction. The event id is not part of the key, because the client chooses it and could rotate it. The check runs before the form is read, so rejected requests count too. People behind one shared address (a college network) share one allowance, which is why the numbers are not lower. One intake makes about 10 Sarvam calls, several of them to translate, and Sarvam allows 60 translate calls a minute for the whole account, so in practice Sarvam will start returning 429 before our own limit does when a venue is busy. That shows up as a 502 from this route. The limiter is per server instance. That is fine on one Render instance and is a known limit beyond that.

### Where the draft token goes later

Every response goes through `sealDraft` inside `assembleIntakeResponse` and `assembleCorrectResponse` in `voice-pipeline.ts`. A signed `draftToken` can be added in that one function.

## 4. Fallbacks and Edge Cases Handled

| Case | Result |
| :--- | :--- |
| No `Content-Length`, or not a number | 411 `LENGTH_REQUIRED` |
| File over 5 MB, or declared body far over 5 MB | 413 `AUDIO_TOO_LARGE` |
| Not an audio type | 415 `BAD_AUDIO_TYPE` |
| Language not in the 10 codes (including `or-IN`) | 400 `BAD_LANGUAGE` |
| `eventId` not a UUID, no file, not multipart | 400 |
| Unknown event | 404 `EVENT_NOT_FOUND` |
| Too many requests | 429 `RATE_LIMITED` with `Retry-After` |
| Saaras, 105B field extraction or transliteration fails | 502 `SARVAM_ERROR` |
| Sarvam timeout (the client reports 504) | 504 `SARVAM_TIMEOUT` |
| `SARVAM_API_KEY` not set on the server | 500 `SERVER_NOT_CONFIGURED` |
| Draft sent to correct has keys the event does not define | Dropped before the model is called |
| Many long fields in the read-back | Translated one sentence at a time; total capped for TTS |
| Empty transcript | 422 `EMPTY_TRANSCRIPT` |
| Model JSON for fields is malformed | 200, all fields in `missingFields`, a follow-up question, no transliteration call |
| TTS fails or returns no audio | 200 with `readBackAudioBase64: null` |
| Translation fails | Read-back and native caption fall back to the English text |
| Caption model fails, returns nothing, or a very long line | Fixed caption sentence |
| Pronunciation lookup fails | Read-back uses the normal name |
| Broken `PRAMAAN_TTS_SPEAKERS` value | Default speakers are used |
| Database error on event lookup | 500 `INTERNAL_ERROR` |

Logging: only the route name, HTTP status and Sarvam endpoint are logged. Audio and transcripts are never logged. Sarvam error bodies are not returned to the client.

## 5. Open Points and Follow-ups

Not built here, waiting on team agreement:

- Saving a voice card. Proposal: a server-signed `draftToken` on both responses and a new `POST /api/cards/confirm` that takes `{eventId, draftToken}`. Needs `draftToken` and confirm types in `src/types/pramaan.ts`. Until then the draft sent to `/api/voice-correct` is client-supplied and is only shape-checked.
- `GET /api/verify/[cardId]/audio` for "Hear this name".

Things to know:

- Odia. This code passes `od-IN` to every wrapper. The current `transcribeSpeech` wrapper turns it into `or-IN`, which the docs say REST STT rejects. That is fixed in the wrapper PR tracked on #9, not here.
- The current `synthesizeSpeech` wrapper sends `inputs` and `target_language_code`. The docs ask for `text` and `language_code`. Until the wrapper fix lands, live TTS is likely to fail, and this route will return null audio.
- Native name. The native-script name is always made by transliterating the English name. If the holder spells their name in their own script in the recording, that spelling is not used. Voice correction cannot change the native name directly either; it can only change the English name, which is then transliterated again. Today the read-back is the only check on the native spelling.
- Speakers. Persona ids for 8 languages come from the Sarvam docs. Kannada and Bengali use a Hindi speaker id until real ids are confirmed with a live call. Sarvam may reject that pairing, so read-back audio may be null for those two languages. Set `PRAMAAN_TTS_SPEAKERS` to override. All of them need a listening check.
- Saaras `keyterms` (event fields, college list) would help names, but the wrapper does not take it yet.
- Saaras REST takes at most 30 seconds of audio. The recorder in #17 should stop at 30 seconds. A longer clip is expected to be rejected by Sarvam, which this route reports as 502. That is not confirmed live.
- Field values in the read-back tail go through translation, so the spoken college or role can differ slightly from the card text. The card fields themselves are not changed.

## 6. Downstream Usage Notes

- #17 (participant UI): post the recording as `audio`. Browsers set `Content-Length` on form posts; a client that streams the body without it gets 411. Play `readBackAudioBase64` as base64 WAV when it is not null, else show `readBackText`. If `missingFields` is not empty, show or play `followUpQuestion` and record again. For a correction, send the last draft as `cardDraft`.
- Error bodies are `ApiErrorResponse` with a `code`.

## 7. Verification and Proof

What is mocked: every Sarvam call (`@/lib/sarvam`) and the database (`@/lib/db/pool`). No test touches the network. Nothing here has been run against the real Sarvam API or a real Postgres yet. One live run per language is still needed, mainly for STT language codes, TTS speakers and how well translation keeps the template.

```
$ npm run lint
> eslint .
(no output, exit 0)

$ npm run typecheck
> tsc --noEmit
(no output, exit 0)

$ npm test
 ✓ tests/pramaan-contracts.test.ts (4 tests)
 ✓ tests/intake-guards.test.ts (6 tests)
 ✓ tests/issue-12-voice-units.test.ts (20 tests)
 ✓ tests/health.test.ts (3 tests)
 ✓ tests/issue-11-mcp.test.ts (5 tests)
 ✓ tests/issue-12-voice-routes.test.ts (27 tests)
 ✓ tests/issue-10-auth-events-cards.test.ts (11 tests)
 ✓ tests/sarvam-wrappers.test.ts (8 tests)

 Test Files  8 passed (8)
      Tests  84 passed (84)

$ npm run build
 ✓ Generating static pages (9/9)
├ ƒ /api/voice-correct                     154 B         103 kB
└ ƒ /api/voice-intake                      154 B         103 kB
(build exit 0; both new routes are listed as dynamic)
```
