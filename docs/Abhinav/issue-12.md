# Issue #12: Voice-to-Fields Intake and Read-Back Correction

- Issue: [#12](https://github.com/TheVicky1/PRAMAAN/issues/12)
- PR: #TBD
- Assignee: Abhinav Singh (`@OfficialAbhinavSingh`)
- Status: Built, unit tested with mocks, and run live against the Sarvam API and a local Postgres on 26 Dec 2026 for Hindi, Tamil and Odia. See section 7 for what was and was not verified.
- Depends on: the wrapper fixes in PR #41 (`fix/sarvam-wrappers`). This branch is rebased on it.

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
5. Native name. If the transcript already has the name in native script (Saaras does this for Hindi, Marathi and Odia), that spelling is used as `fullNameNative`. 105B is asked to copy the name from the transcript, and the answer is accepted only if it is in the transcript letter for letter, is not in Latin letters, and has as many words as the English name. In every other case (Saaras writes the name in Latin letters for Tamil, Telugu, Kannada, Malayalam, Bengali, Gujarati and Punjabi) `transliterateName` from `en-IN` gives `fullNameNative`. The copy call is skipped when the English name is found in the transcript as it is.
6. Read-back. An English template is split into a lead, one short sentence per field, and a closing line. The sentences are packed into pieces of at most 900 characters (Mayura takes 1,000) and each piece is translated with `translateText`. A normal card needs one call for the lead and one for the rest. The lead is a fixed sentence, so its translation is kept in memory per language. The name is never sent to translation. It is placed between the translated parts afterwards, so no model can change it. The read-back always speaks the native name that the card will carry.
7. Pronunciation fixes. `pronunciation_fixes` is searched by `lower(original_name)` and `language_code` for the full name (either script) and for each word. A full-name fix replaces the whole name. A one-word fix (a surname, say) replaces that word. The respelling is used only in the text sent to TTS. `readBackText` and the card fields keep the real name.
8. `synthesizeSpeech`. The wrapper picks the v4-flash speaker for the language (`BULBUL_DEFAULT_SPEAKERS`). Text is capped at 2,400 characters. If it is too long, the field part is shortened and the name and follow-up question are kept.
9. Captions. 105B writes one first-person line with no name and no hashtags. `translateText` makes the native version. The event hashtag and handles are added after translation, so they stay as typed. The name is left out of captions on purpose, so it cannot be altered there.
10. `assembleIntakeResponse` builds the response.

If fields are missing, `followUpQuestion` is the model's question, or a translated "Please tell me your ..." if the model gave none. It is also added to the end of the read-back.

### Correction steps

1. Same guards. `cardDraft` is validated with zod (bounded lengths, at most 12 fields).
2. Load the event. The draft comes from the client, so `sanitiseDraft` drops every field the event does not define and caps each value at 200 characters. Extra keys such as `status` never come back in the response.
3. Transcribe the correction (empty gives 422).
4. Ask 105B for `{"updates": {"<key>": "<value>"}}`. The system prompt lists only the event's field names. Client text (draft values, transcript) is only in the user message. The prompt says how to read "my college is A, not B": the new value is A, and the rejected value is never returned.
5. `parseFieldUpdates` keeps only `fullNameEn` (or a name key such as `name`) and the event's fields. Everything else is dropped, including `fullNameNative`.
6. Apply only those keys. The English name changes only when the new name differs from the current one after trimming. When the holder spoke about the name, a native-script spelling in the correction transcript is used for `fullNameNative` (same letter-for-letter check as intake). If there is none, the name is transliterated again, and only if the English name changed.
7. Build the read-back again and return `VoiceCorrectResponse`.

If the model output has no JSON, cannot be parsed, or names no valid key, the draft is returned unchanged and the read-back asks the holder to say the correction again.

### Rate limits

In memory, per route and IP: 20 per minute for intake, 30 per minute for correction. The event id is not part of the key, because the client chooses it and could rotate it. The check runs before the form is read, so rejected requests count too. People behind one shared address (a college network) share one allowance, which is why the numbers are not lower. One intake makes 7 to 9 Sarvam calls, two or three of them to translate, and Sarvam allows 60 translate calls a minute for the whole account, so in practice Sarvam will start returning 429 before our own limit does when a venue is busy. That shows up as a 502 from this route. The limiter is per server instance. That is fine on one Render instance and is a known limit beyond that.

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
| Many long fields in the read-back | Translated in pieces under 900 characters; total capped for TTS |
| Model's copy of the native name differs from the transcript, or the copy call fails | Ignored; the name is transliterated instead |
| Empty transcript | 422 `EMPTY_TRANSCRIPT` |
| Model JSON for fields is malformed | 200, all fields in `missingFields`, a follow-up question, no transliteration call |
| TTS fails or returns no audio | 200 with `readBackAudioBase64: null` |
| Translation fails | Read-back and native caption fall back to the English text |
| Caption model fails, returns nothing, or a very long line | Fixed caption sentence |
| Pronunciation lookup fails | Read-back uses the normal name |
| Database error on event lookup | 500 `INTERNAL_ERROR` |

Logging: only the route name, HTTP status and Sarvam endpoint are logged. Audio and transcripts are never logged. Sarvam error bodies are not returned to the client.

## 5. Open Points and Follow-ups

Not built here, waiting on team agreement:

- Saving a voice card. Proposal: a server-signed `draftToken` on both responses and a new `POST /api/cards/confirm` that takes `{eventId, draftToken}`. Needs `draftToken` and confirm types in `src/types/pramaan.ts`. Until then the draft sent to `/api/voice-correct` is client-supplied and is only shape-checked.
- `GET /api/verify/[cardId]/audio` for "Hear this name".

Things to know:

- Transliteration can change a name. In a live call `transliterateName` turned "Subhashree Panda" into an Odia spelling that reads "Pande". This still applies whenever the transcript does not carry the name in native script, which is the normal case for Tamil, Telugu, Kannada, Malayalam, Bengali, Gujarati and Punjabi. The read-back says the native name, so the holder hears it, but there is no other check. A way for the holder to fix the native spelling on screen would close this.
- English name. For Hindi, Marathi and Odia the English name is 105B's own romanisation of the native script. In the live run the same Odia audio gave "Shubhashree Panda" once and "Subhashree Panda" once. The holder can correct it by voice.
- Speakers. All 10 languages use the wrapper's default speaker. This branch has no speaker map of its own any more. Only Hindi, Tamil and Odia audio was produced in this run.
- Saaras `keyterms` (event fields, college list) would help names, but the wrapper does not take it yet.
- Saaras REST takes at most 30 seconds of audio. The recorder in #17 should stop at 30 seconds. A longer clip is expected to be rejected by Sarvam, which this route reports as 502. That was not tried live.
- Field values in the read-back tail go through translation, so the spoken college or role can differ slightly from the card text. The card fields themselves are not changed.

## 6. Downstream Usage Notes

- #17 (participant UI): post the recording as `audio`. Browsers set `Content-Length` on form posts; a client that streams the body without it gets 411. Play `readBackAudioBase64` as base64 WAV when it is not null, else show `readBackText`. If `missingFields` is not empty, show or play `followUpQuestion` and record again. For a correction, send the last draft as `cardDraft`.
- Error bodies are `ApiErrorResponse` with a `code`.

## 7. Verification and Proof

### Unit and route tests

Every Sarvam call (`@/lib/sarvam`) and the database (`@/lib/db/pool`) are mocked in the tests. No test touches the network.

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
 ✓ tests/issue-12-voice-units.test.ts (23 tests)
 ✓ tests/health.test.ts (3 tests)
 ✓ tests/issue-11-mcp.test.ts (5 tests)
 ✓ tests/issue-12-voice-routes.test.ts (34 tests)
 ✓ tests/issue-10-auth-events-cards.test.ts (11 tests)
 ✓ tests/sarvam-wrappers.test.ts (17 tests)

 Test Files  8 passed (8)
      Tests  103 passed (103)

$ npm run build
 ✓ Compiled successfully
 ✓ Generating static pages (9/9)
├ ƒ /api/voice-correct                     154 B         103 kB
└ ƒ /api/voice-intake                      154 B         103 kB
(build exit 0)
```

### Live run, 26 Dec 2026

Setup: `next dev` on port 3421, the real Sarvam API, a local Postgres with the schema and two test events (fields `name, college, role` and `name, college, role, city`). The speech clips were made with Bulbul v4-flash, so they are clean synthetic voices, not people. Requests were sent with curl as `audio/wav`. About 63 Sarvam calls were used in total. The test rows were deleted afterwards.

The missing-field case used the same intro clip against the event that also asks for `city`.

| | Hindi `hi-IN` | Tamil `ta-IN` | Odia `od-IN` |
| :--- | :--- | :--- | :--- |
| Intake transcript | `नमस्ते, मेरा नाम अभिनव सिंह है। मैं स्केलर स्कूल ऑफ टेक्नोलॉजी में पढ़ता हूँ। मैं इस हैकथॉन में प्रतिभागी हूँ।` | `வணக்கம், என் பெயர் Karthik Subramanian. நான் Anna University-இல் படிக்கிறேன். நான் இந்த hackathon-இல் வழிகாட்டியாக இருக்கிறேன்.` | `ନମସ୍କାର, ମୋ ନାମ ଶୁଭଶ୍ରୀ ପଣ୍ଡା। ମୁଁ ଉତ୍କଳ ବିଶ୍ୱବିଦ୍ୟାଳୟରେ ପଢ଼େ। ମୁଁ ଏହି hackathon-ରେ ସ୍ୱେଚ୍ଛାସେବୀ ଅଛି।` |
| `fullNameEn` | Abhinav Singh | Karthik Subramanian | Shubhashree Panda (Subhashree Panda on the second request) |
| `fullNameNative` | अभिनव सिंह | கார்த்திக் சுப்ரமணியன் | Wrong in this run: `ଶୁଭାଶି୍ରୀ ପଣ୍ଡା`, then `ସୁଭାଷ୍ରୀ ପାଣ୍ଡେ`. See "What broke" below. |
| `fields` | college: Scaler School of Technology, role: Participant | college: Anna University, role: Mentor | college: Utkal University, role: Volunteer |
| `missingFields` (3-field event) | none | none | none |
| `missingFields` (event with `city`) | `city`, follow-up `क्या आप कृपया बता सकते हैं कि आप किस शहर से हैं?` | not run (call budget) | `city`, follow-up `ଆପଣ କେଉଁ ସହରରେ ରହୁଛନ୍ତି, ଦୟାକରି ଜଣାଇବେ କି?` |
| `readBackText` | `कृपया ध्यान दीजिए और अपना कार्ड देख लीजिए। नाम अभिनव सिंह. महाविद्यालयः स्केलर स्कूल ऑफ टेक्नोलॉजी। भूमिका: प्रतिभागी। यदि कुछ गलत है, तो उसे सुधारें।` | `தயவுசெய்து கேளுங்கள், உங்கள் அட்டையைச் சரிபார்த்துப் பாருங்கள். பெயர்: கார்த்திக் சுப்ரமணியன். கல்லூரி: அண்ணா பல்கலைக்கழகம். பங்கு: வழிகாட்டியர். ஏதேனும் தவறு இருந்தால், திருத்தத்தைச் சொல்லுங்கள்.` | `ଦୟାକରି ଶୁଣନ୍ତୁ ଏବଂ ଆପଣଙ୍କ କାର୍ଡ ଯାଞ୍ଚ କରନ୍ତୁ। ନାମ: ଶୁଭାଶି୍ରୀ ପଣ୍ଡା. ମହାବିଦ୍ୟାଳୟ: ଉତ୍କଳ ବିଶ୍ୱବିଦ୍ୟାଳୟ। ଭୂମିକା: ସ୍ୱେଚ୍ଛାସେବୀ। ଯଦି କିଛି ତ୍ରୁଟି ଥାଏ, ତେବେ ସଂଶୋଧନ କୁହନ୍ତୁ ।` |
| Read-back audio | WAV, RIFF header ok, 22,050 Hz, 11.3 s | WAV, RIFF ok, 22,050 Hz, 12.2 s | WAV, RIFF ok, 22,050 Hz, 11.8 s |
| Intake time | 4.9 s (first request, includes compile) | 4.8 s | 3.6 s |
| Intake with missing field, time | 4.3 s | not run | 4.1 s |
| Correction transcript | `मेरा college IIT Delhi है, Scalar School of Technology नहीं।` | `என் கல்லூரி IIT Madras, Anna University இல்லை.` | `ମୋ college IIT Bhubaneswar, Utkal University ନୁହେଁ।` |
| Correction result | college: IIT Delhi (after the prompt fix), role and name unchanged | college: IIT Madras, rest unchanged | college: IIT Bhubaneswar, rest unchanged |
| Correction time | 2.8 s | 2.6 s | 2.8 s |

The audio was checked by header and length only. Nobody listened to it.

Captions from the Hindi intake:

```
socialCaptionEn:     Just received my event card for the Sarvam Year-End Hackathon at Scaler School of Technology. Excited to participate and build something great! #SarvamHack @SarvamAI
socialCaptionNative: मुझे स्केलर स्कूल ऑफ टेक्नोलॉजी में आयोजित सर्वम वर्ष-अंत हैकथॉन के लिए अपना कार्यक्रम कार्ड प्राप्त हुआ है। भाग लेने और कुछ महान बनाने के लिए उत्साहित! #SarvamHack @SarvamAI
```

Refusals, all live, none of them reached Sarvam:

```
no Content-Length (chunked)   411 {"error":"Content-Length is required.","code":"LENGTH_REQUIRED"}
6 MB file                     413 {"error":"Audio is larger than 5 MB.","code":"AUDIO_TOO_LARGE"}
application/json as audio     415 {"error":"Unsupported audio type.","code":"BAD_AUDIO_TYPE"}
unknown event id              404 {"error":"Event not found","code":"EVENT_NOT_FOUND"}
languageCode=or-IN            400 {"error":"languageCode must be one of the 10 supported codes.","code":"BAD_LANGUAGE"}
31st voice-correct in a minute 429 {"error":"Too many requests. Please wait and try again.","code":"RATE_LIMITED"}  Retry-After: 60
```

### What broke live and what was changed

1. Correction picked the rejected value. For "my college is IIT Delhi, not Scalar School of Technology" 105B returned the college as "Scalar School of Technology". The system prompt now explains the "A, not B" pattern. Run again live for Hindi, Tamil and Odia: all three returned the right college.
2. Odia native name came out wrong. Saaras wrote the name correctly in Odia script (`ଶୁଭଶ୍ରୀ ପଣ୍ଡା`). The pipeline threw that away, took 105B's English spelling and transliterated it back, which gave `ଶୁଭାଶି୍ରୀ ପଣ୍ଡା` once and `ସୁଭାଷ୍ରୀ ପାଣ୍ଡେ` (Pande) once. The pipeline now keeps the transcript's own native spelling when it is there (intake step 5). The copy prompt was checked live on its own for the Hindi and Odia transcripts and returned `अभिनव सिंह` and `ଶୁଭଶ୍ରୀ ପଣ୍ଡା`, both letter for letter, in 0.1 to 0.25 s. The full route was not run again after this change, to stay inside the call budget, so the Odia row above still shows the old output.
3. Fewer calls. Field sentences are now sent in one translate call when they fit, and the fixed lead sentence is translated once per language.

### Not verified yet

- The full intake route for Hindi and Odia after the native-name change (only the new step was checked live, and the rest by tests).
- A real human voice, a noisy room, a phone microphone, and webm or m4a uploads from a browser. All clips here were clean synthetic WAV.
- The other seven languages on these routes.
- Whether the read-back audio sounds right. It was not listened to.
- Name correction by voice, and the pronunciation-fix path with a real row in `pronunciation_fixes`.
- Audio longer than 30 seconds, translate input near 1,000 characters, and Sarvam rate limits under load.
- Small wording issues seen in the output: the name is followed by a Latin full stop, Mayura dropped the colon after "Name" in Hindi, and it translated "role: Mentor" in Tamil as `பங்கு: வழிகாட்டியர்`. The card fields are not affected.
