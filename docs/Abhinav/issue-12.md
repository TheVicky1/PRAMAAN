# Issue #12: Voice-to-Fields Intake and Read-Back Correction

- Issue: [#12](https://github.com/TheVicky1/PRAMAAN/issues/12)
- PR: #42. Saving cards and "Hear this name" came in a later PR.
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
| `src/lib/intake/draft-token.ts`, `confirm-card.ts`, `src/app/api/cards/confirm/route.ts` | Signed drafts and saving a voice card. |
| `src/lib/voice/name-audio.ts`, `src/app/api/verify/[cardId]/audio/route.ts` | "Hear this name". |
| `tests/issue-12-confirm-card.test.ts`, `tests/issue-12-name-audio.test.ts` | Tests for both. |
| `.env.example` | Adds the optional `PRAMAAN_PROXY_HOPS` note (same block as the other intake branches). |

## 3. Approach and How It Was Solved

### Request format

Both routes take `multipart/form-data`.

| Field | Intake | Correct | Notes |
| :--- | :--- | :--- | :--- |
| `audio` | yes | yes | Max 5 MB. webm, ogg, opus, wav, mp3, m4a/mp4, aac, flac. |
| `eventId` | yes | yes | UUID. |
| `languageCode` | yes | yes | One of the 10 codes in `LanguageCode`. Odia is `od-IN` (see the note on Odia in section 5). |
| `draftToken` | no | yes | The token from the last response. Use this one: without it the result cannot be saved. |
| `cardDraft` | no | only without `draftToken` | JSON string of the `cardDraft` from intake. Its `languageCode` must equal the form's. |

```bash
curl -X POST http://localhost:3000/api/voice-intake \
  -F audio=@intro.webm -F eventId=<uuid> -F languageCode=hi-IN
```

### Intake steps

1. Guards, in this order: `Content-Length` present and numeric (411), declared body size (413), rate limit (429 with `Retry-After`), then the form is read: form shape, language, event id, file present, file size (413), file type (415). The first three run before the body is read. Nothing before this point calls Sarvam or the database.
2. Load the event. Required fields come from `events.theme_config.fields`. Unknown event gives 404.
3. `transcribeSpeech` in `codemix` mode. An empty transcript gives 422.
4. `structureFieldsFromSpeech` (Sarvam 105B). The server then keeps only the event's own fields and works out `missingFields` itself, so it does not depend on the model's list. A name is always required. If the model puts native script in the English name, it is turned into English letters with `transliterateName`. If that fails, the name counts as missing and the holder is asked for it.
5. Native name. If the transcript already has the name in native script (Saaras does this for Hindi, Marathi and Odia), that spelling is used as `fullNameNative`. 105B is asked to copy the name from the transcript. The copy is used only if all of these hold:
   - it has only letters and marks of the request language's own script, plus spaces, dots, hyphens and zero-width joiners (no digits, no other script);
   - it is in the transcript letter for letter, compared in NFC with runs of spaces collapsed, and it is a whole run of words, not a piece cut out of a longer word;
   - it has as many words as the English name;
   - written back in English letters with `transliterateName`, it is close to `fullNameEn` (edit-distance similarity of at least 0.6 on the whole name and 0.7 on each word). This is what stops a parent's name or a phrase such as "my name" from being taken. If this call fails, the copy is not used.

   In every other case (Saaras writes the name in Latin letters for Tamil, Telugu, Kannada, Malayalam, Bengali, Gujarati and Punjabi) `transliterateName` from `en-IN` gives `fullNameNative`. The copy call is skipped when the English name is found in the transcript as it is.
6. Read-back. An English template is split into a lead, one short sentence per field, and a closing line. The sentences are packed into pieces of at most 900 characters (Mayura takes 1,000) and each piece is translated with `translateText`. A normal card needs one call for the rest after the lead. Fixed sentences (the lead and "In English letters it is written:") are translated once per language and kept in memory. Neither name is ever sent to translation. They are placed between the translated parts afterwards, so no model can change them. The order is: lead, native name, the English-letters sentence with `fullNameEn`, the fields, the follow-up question. `readBackText` always shows the names exactly as the card will carry them. The audio says the same, except where an accepted pronunciation fix replaces the native name for speech (step 7).
7. Pronunciation fixes. `pronunciation_fixes` is searched by `lower(original_name)` and `language_code` for the full name (either script) and for each word. A full-name fix replaces the whole name. A one-word fix (a surname, say) replaces that word. The respelling is used only in the text sent to TTS. `readBackText` and the card fields keep the real name.
8. `synthesizeSpeech`. The wrapper picks the v4-flash speaker for the language (`BULBUL_DEFAULT_SPEAKERS`). Text is capped at 2,400 characters. If it is too long, the field part is shortened first, then the follow-up question. The lead and both names are kept whole. All cuts (200, 300, 900 and 2,400 characters) are made on grapheme boundaries, so a letter is never separated from its marks.
9. Captions. 105B writes one first-person line with no name and no hashtags. `translateText` makes the native version. The event hashtag and handles are added after translation, so they stay as typed. The name is left out of captions on purpose, so it cannot be altered there.
10. `assembleIntakeResponse` builds the response.

If fields are missing, `followUpQuestion` is the model's question, or a translated "Please tell me your ..." if the model gave none. It is capped at 300 characters and is also added to the end of the read-back.

### Correction steps

1. Same guards. `cardDraft` is validated with zod (bounded lengths, at most 12 fields).
2. Load the event. The draft comes from the client, so `sanitiseDraft` drops every field the event does not define and caps each value at 200 characters. Extra keys such as `status` never come back in the response.
3. Transcribe the correction (empty gives 422).
4. Ask 105B for `{"updates": {"<key>": "<value>"}}`. The system prompt lists only the event's field names. Client text (draft values, transcript) is only in the user message. The prompt says how to read "my college is A, not B": the new value is A, and the rejected value is never returned.
5. `parseFieldUpdates` keeps only `fullNameEn` (or a name key such as `name`) and the event's fields. Everything else is dropped, including `fullNameNative`.
6. Apply only those keys. The English name changes only when the new name differs from the current one after trimming. When it did not change, the native name is left exactly as it is, and no copy step runs. When it changed, a native-script spelling in the correction transcript is used for `fullNameNative` if it passes the same checks as in intake and is not the spelling on the card now (that one is being rejected). Otherwise the new English name is transliterated.
7. Build the read-back again and return `VoiceCorrectResponse`.

If the model output has no JSON, cannot be parsed, or names no valid key, the draft is returned unchanged and the read-back asks the holder to say the correction again.

### Rate limits

In memory, per route and client address: 20 per minute for intake, 30 per minute for correction. The event id is not part of the key, because the client chooses it and could rotate it. The check runs before the form is read, so rejected requests count too. People behind one shared address (a college network) share one allowance, which is why the numbers are not lower. The limiter is per server instance. That is fine on one Render instance and is a known limit beyond that. Expired keys are pruned and the map is capped at 20,000 keys.

The address is the rightmost entry of `x-forwarded-for`, the one our own proxy appended. Entries further left can be typed by the client, so they are not used. `PRAMAAN_PROXY_HOPS` (default 1) says how many entries from the right to count if the host has more than one proxy in front of the app. The right value for Render has not been checked on the deployed service yet. A value that is too small only makes more people share one allowance. It never lets a client pick its own key.

Sarvam calls per request (the Sarvam client may retry each failed call once):

| Request | Calls |
| :--- | :--- |
| Intake, name in Latin letters in the transcript (Tamil and six others) | 7: STT, field extraction, transliteration, one translate for the fields, TTS, caption, caption translate |
| Intake, name in native script (Hindi, Marathi, Odia) | 8: the transliteration is replaced by the copy call and one transliteration back to English |
| Intake, worst case | about 12: the above plus the first-time translation of the two fixed sentences for a language, a rejected copy followed by a normal transliteration, a follow-up question that has to be translated, and extra translate calls for very long fields |
| Correction, a field | 4: STT, 105B, translate, TTS |
| Correction, the name | up to 7: adds the copy call and one or two transliterations |

Sarvam allows 60 translate calls a minute for the whole account, so on a busy day Sarvam can answer 429 before our own limit does. That comes back from these routes as 503 `UPSTREAM_BUSY` with `Retry-After: 5`.

### Saving a voice card (`POST /api/cards/confirm`)

Added after #42. Before this, only document uploads reached the review queue.

1. `voice-intake` returns `draftToken`: the draft, the event id, a new card id and an expiry one hour away, signed with `AUTH_SECRET`. It is null until there is a name.
2. For a correction the client sends `draftToken` instead of `cardDraft`, and gets a new token for the changed draft. The old `cardDraft` field still works, but its answer has `draftToken: null`, because the server cannot vouch for text that only came from the browser.
3. When the holder says the card is right, the client sends JSON `{eventId, draftToken}`. The card is saved as `pending`, or as `flagged` when a required detail is missing or the name could not be written in the holder's script. The answer is `{cardId, status}`: 201 the first time, 200 if the same token is sent again. Sending it twice never makes two cards.

The token can be read by anyone who has it, but not changed. It holds nothing that is not already in the same response.

### "Hear this name" (`GET /api/verify/[cardId]/audio`)

Returns the name as WAV, so `<audio src={audioUrl}>` works. `GET /api/verify/[cardId]` gives this address as `audioUrl` for approved cards and null for all others.

- Only `valid` cards speak. The status is read from the database on every request, so a revoked card goes silent at once.
- It takes a card id, never text, so it can't be used as a free speech service.
- An accepted pronunciation fix is used. If the holder agreed to a voice clone, their own voice is used, and Bulbul stands in when that fails or takes over 10 seconds.
- Sounds are kept in server memory (the last 200). People who scan at the same moment share one Sarvam call.
- Limits: 60 requests a minute per address, and 1,000 new sounds a day for everyone.
- `Range` requests are answered with 206, which Safari needs before it plays audio.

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
| Saaras answers 400 or 422 to the audio (too long, unreadable, unsupported) | 422 `AUDIO_REJECTED` |
| Sarvam answers 429 | 503 `UPSTREAM_BUSY` with `Retry-After: 5` |
| Model puts native script in the English name | Transliterated to English letters; if that fails the name is asked for again |
| Model copies another person's name, a non-name phrase, a cut-off name, digits or another script as the native name | Copy ignored; the name is transliterated instead |
| Sarvam timeout (the client reports 504) | 504 `SARVAM_TIMEOUT` |
| `SARVAM_API_KEY` not set on the server | 500 `SERVER_NOT_CONFIGURED` |
| Draft sent to correct has keys the event does not define | Dropped before the model is called |
| Many long fields in the read-back | Translated in pieces under 900 characters; total capped for TTS |
| Model's copy of the native name differs from the transcript, or the copy or its check call fails | Ignored; the name is transliterated instead |
| Empty transcript | 422 `EMPTY_TRANSCRIPT` |
| Model JSON for fields is malformed | 200, all fields in `missingFields`, a follow-up question, no transliteration call |
| TTS fails or returns no audio | 200 with `readBackAudioBase64: null` |
| Translation fails | Read-back and native caption fall back to the English text |
| Caption model fails, returns nothing, or a very long line | Fixed caption sentence |
| Pronunciation lookup fails | Read-back uses the normal name |
| Database error on event lookup | 500 `INTERNAL_ERROR` |
| Token changed, over an hour old, or for another event | 400 `BAD_DRAFT_TOKEN`, record again |
| Event deleted before the card is confirmed | 404 `EVENT_NOT_FOUND` |
| "Hear this name" on a card that is not approved | 409 `CARD_NOT_VALID` |

Logging: only the route name, HTTP status and Sarvam endpoint are logged. Audio and transcripts are never logged. Sarvam error bodies are not returned to the client.

## 5. Open Points and Follow-ups

Things to know:

- Odia language code. The issue text asks for `or-IN` for Saaras. This code sends `od-IN` to Saaras, because the live REST API answers 400 to `or-IN` (checked on 26 Dec 2026). `or-IN` is only for realtime STT and Dictate. Clients of these routes always send `od-IN`.
- Content-Length behind the proxy. The routes answer 411 when there is no `Content-Length`. Whether the deployed proxy passes it through is not checked. If it re-chunks uploads, every request would get 411. Check with one curl against the deployed URL after deploy.
- `PRAMAAN_PROXY_HOPS` is unchecked on Render (see Rate limits).
- Native-only name fixes by voice are not possible. If the English name is right and only the native spelling is wrong, voice correction leaves the native name alone. It needs an on-screen edit, which is not part of this issue.
- The similarity check cannot tell very close names apart (Aarav and Arav). In a correction the spelling already on the card is refused, which covers the usual "A, not B" case. A wrong pick between two close new names is still possible, and the read-back is the check for that.
- The English name in the read-back is spoken as a word, not letter by letter. Whether Bulbul reads Latin names well inside each language, and whether spelling the letters out is better, needs a listening test.

- Transliteration can change a name. In a live call `transliterateName` turned "Subhashree Panda" into an Odia spelling that reads "Pande". This still applies whenever the transcript does not carry the name in native script, which is the normal case for Tamil, Telugu, Kannada, Malayalam, Bengali, Gujarati and Punjabi. The read-back says the native name, so the holder hears it, and the screen should show it (see section 6), but there is no other check. A way for the holder to fix the native spelling on screen would close this.
- English name. For Hindi, Marathi and Odia the English name is 105B's own romanisation of the native script. In the live run the same Odia audio gave "Shubhashree Panda" once and "Subhashree Panda" once. The holder can correct it by voice.
- Speakers. All 10 languages use the wrapper's default speaker. This branch has no speaker map of its own any more. Only Hindi, Tamil and Odia audio was produced in this run.
- Saaras `keyterms` (event fields, college list) would help names, but the wrapper does not take it yet.
- Saaras REST takes at most 30 seconds of audio. The recorder in #17 should stop at 30 seconds. A longer clip is expected to be rejected by Sarvam with 400 or 422, which this route reports as 422 `AUDIO_REJECTED`. That was not tried live.
- Field values in the read-back tail go through translation, so the spoken college or role can differ slightly from the card text. The card fields themselves are not changed.

## 6. Downstream Usage Notes

- #17 (participant UI): post the recording as `audio`. Browsers set `Content-Length` on form posts; a client that streams the body without it gets 411. Play `readBackAudioBase64` as base64 WAV when it is not null, else show `readBackText`. If `missingFields` is not empty, show or play `followUpQuestion` and record again. For a correction, send the last `draftToken`. When the holder taps "Looks good", post `{eventId, draftToken}` to `/api/cards/confirm`. If someone confirms, then corrects and confirms again, that makes a second card, so hide the correction button once a card is saved. The UI must also show both `cardDraft.fullNameEn` and `cardDraft.fullNameNative` on screen next to the read-back, so the holder can read the spellings and not only hear them. Handle 422 `AUDIO_REJECTED` and `EMPTY_TRANSCRIPT` by asking for a new recording, and 503 `UPSTREAM_BUSY` and 429 by waiting for `Retry-After`.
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
 ✓ tests/intake-guards.test.ts (8 tests)
 ✓ tests/issue-12-voice-units.test.ts (33 tests)
 ✓ tests/health.test.ts (3 tests)
 ✓ tests/issue-11-mcp.test.ts (5 tests)
 ✓ tests/issue-12-voice-routes.test.ts (46 tests)
 ✓ tests/issue-10-auth-events-cards.test.ts (11 tests)
 ✓ tests/sarvam-wrappers.test.ts (22 tests)

 Test Files  8 passed (8)
      Tests  132 passed (132)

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

1. Correction picked the rejected value. For "my college is IIT Delhi, not Scalar School of Technology" 105B returned the college as "Scalar School of Technology". The system prompt now explains the "A, not B" pattern. This is a prompt change. A unit test can only show that the sentence is in the prompt, not that the model follows it. The proof is the live run: after the change Hindi, Tamil and Odia all returned the right college.
2. Odia native name came out wrong. Saaras wrote the name correctly in Odia script (`ଶୁଭଶ୍ରୀ ପଣ୍ଡା`). The pipeline threw that away, took 105B's English spelling and transliterated it back, which gave `ଶୁଭାଶି୍ରୀ ପଣ୍ଡା` once and `ସୁଭାଷ୍ରୀ ପାଣ୍ଡେ` (Pande) once. The pipeline now keeps the transcript's own native spelling when it is there (intake step 5). The copy prompt was checked live on its own for the Hindi and Odia transcripts and returned `अभिनव सिंह` and `ଶୁଭଶ୍ରୀ ପଣ୍ଡା`, both letter for letter, in 0.1 to 0.25 s. The full route was not run again after this change, to stay inside the call budget, so the Odia row above still shows the old output.
3. After a second review (27 Dec 2026, no live calls) the native-name copy got more checks: script of the language, whole-word match, NFC, and a transliteration back to English that must be close to `fullNameEn`. The read-back now also says the English spelling. After that the full intake route was run live once each for Hindi, Odia and Tamil (27 Dec 2026, about 30 Sarvam calls, clean synthetic clips). Hindi gave `Dnyaneshwar Kulkarni` / `ज्ञानेश्वर कुलकर्णी` and Odia gave `Shubhashree Panda` / `ଶୁଭଶ୍ରୀ ପଣ୍ଡା`, both native names copied from the transcript and accepted by the new check. Tamil, where Saaras writes the name in Latin letters, gave `Karthik Subramanian` / `கார்த்திக் சுப்ரமணியன்` by transliteration. All three read-backs carried the native name and the sentence with the English spelling, with audio, in 4.2 to 5.1 s. The correction route and the new 422 and 503 mappings were not run live after this round.
4. Fewer calls. Field sentences are now sent in one translate call when they fit, and the fixed lead sentence is translated once per language.

### Not verified yet

- From the 27 Dec 2026 changes: the correction route, the similarity threshold on names other than the three run live, how Bulbul sounds reading the English spelling, and the 422 and 503 mappings against real Sarvam errors.
- A real human voice, a noisy room, a phone microphone, and webm or m4a uploads from a browser. All clips here were clean synthetic WAV.
- The other seven languages on these routes.
- Whether the read-back audio sounds right. It was not listened to.
- Name correction by voice, and the pronunciation-fix path with a real row in `pronunciation_fixes`.
- Audio longer than 30 seconds, translate input near 1,000 characters, and Sarvam rate limits under load.
- Small wording issues seen in the output: the name is followed by a Latin full stop, Mayura dropped the colon after "Name" in Hindi, and it translated "role: Mentor" in Tamil as `பங்கு: வழிகாட்டியர்`. The card fields are not affected.

### Saving a card and "Hear this name", 27 Dec 2026

`npm run lint`, `npm run typecheck` and `npm run build` pass. `npm test`: 31 files, 496 passed, 26 of them new.

Live run: production build, the real Sarvam API, a throwaway Postgres, and a made-up Hindi name spoken by Bulbul.

| Step | Result |
| :--- | :--- |
| Intake | 200 in 3.9 s, Meena Kumari / मीना कुमारी, role volunteer |
| Correction, "not volunteer, mentor", with the token | 200 in 2.8 s, role mentor, name unchanged |
| Confirm sent twice at once | 201 and 200, same card id, one row |
| Changed token, and another event's id | 400, 400 |
| Organiser's queue | The card is there as `pending` |
| Audio before approval, after approval, after revoking | 409, 200, 409 |
| Same name again | 2 ms from memory, 223 ms the first time |
| Playback in Chrome | Plays to the end, 0.96 s |
| A cloned voice id that does not exist | Falls back to Bulbul, 200 |

Not tested: a real cloned voice on this route, Safari or a real iPhone, and languages other than Hindi.
