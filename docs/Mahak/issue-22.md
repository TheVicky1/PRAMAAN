# Issue #22: Agnipariksha runner and owner judgment

Built in two PRs: first the runner, then the page where people judge their own names.

## 1. What Was Solved

- `POST /api/agnipariksha/run` runs Hear, Write and Say for items that have no result yet.
- `POST /api/agnipariksha/read` checks a photo of a volunteer's printed letter for the Read step.
- `npm run agnipariksha:run` loops the batches within Sarvam's rate limits.
- All four steps save to `agnipariksha_results`.
- `/agnipariksha/judge` lets each person listen to their names and answer "That is my name" or "Needs fix".
- For "Needs fix", 105B suggests other spellings. The person listens to each one and picks the right one, which is saved in `pronunciation_fixes`.
- `/agnipariksha/letter` is the page they print or photograph for the Read step.
- `src/lib/agnipariksha/gap.ts` works out the Gap Number.

## 2. Approach & How It Was Solved

| Step | What is sent | Automatic check |
| :--- | :--- | :--- |
| Hear | The owner's recording, to Saaras. No `keyterms`, as they would give away the answer | Transcript contains the owner's native or English spelling |
| Read | One photo of the letter, to one Document AI job for all names | Each field equals the owner's native spelling |
| Write | English spelling to native script, then back to English | The native output equals the owner's native spelling. The way back is recorded, not scored |
| Say | "Name: X." with the owner's native spelling, to Bulbul, then the clip to Saaras | Transcript contains the owner's native or English spelling |

Key files:
- `src/lib/agnipariksha/match.ts`: exact spelling check. Ignores only case, punctuation, spacing and invisible joiners.
- `src/lib/agnipariksha/runner.ts`: the three batch steps and saving.
- `src/lib/agnipariksha/read.ts`: letter labels and the photo check.
- `src/lib/agnipariksha/judge-link.ts`: signed private link per volunteer. `judgePath(volunteerId)` is what the submit form (#18) should return.

- `src/lib/agnipariksha/judge.ts`: loads a person's names and clips, and saves their answers.
- `src/lib/agnipariksha/respell.ts`: asks for other spellings, speaks them, and saves the chosen one.
- `src/lib/agnipariksha/judge-http.ts`: the private link check and rate limit shared by the judge routes.
- `src/components/agnipariksha/`: the page parts.

Judge routes, all under `/api/agnipariksha/` and all needing the private link: `judge` (save an answer), `audio/[resultId]` (the clip), `respell` (suggestions with clips), `respell/accept` (save the choice).

Gap Number: of the clips people rejected, the share that the automatic check had passed. It is `null`, not 0, until someone rejects a clip.

Schema: `audio_data` and `audio_mime` on items (the owner's recording) and on results (the Say clip), `round_trip_output` on results, and a unique index on `(item_id, step)`.

Access: the run route needs `AGNIPARIKSHA_RUN_KEY`, because organiser signup is open and each run spends credits. The read route needs the volunteer's private link.

## 3. Fallbacks & Edge Cases

- A failed Sarvam call writes no row. The item stays pending and the next run tries it again.
- A silent recording is reported, not counted as a Hear failure.
- `transliterateName` returns its input when Sarvam sends no text. That is treated as a failed call.
- A name missing from the letter photo is counted as a failure only after the volunteer confirms the whole letter is visible.
- The script stops when a whole batch fails (bad key, no credits, outage).
- The letter photo is not stored by us. Sarvam keeps Document AI job data for 8 days.

- The answer buttons work only after the clip has played to the end.
- An answer can be changed until a fix is accepted. The original clip still counts as wrong after a fix.
- A saved fix changes how PRAMAAN says that name for everyone, so the server accepts only spellings it suggested itself, never typed text.
- 105B often repeats the original name when asked for "other spellings". We ask three narrower questions instead (vowels, consonants, split into parts), drop broken or incomplete answers, and ask once more if nothing is left.
- Large phone photos are made smaller in the browser before upload.

Known limits:
- The check is strict about spelling variants that sound the same (पंडा and पण्डा). This can lower the automatic pass rates.
- Two runs started at the same moment cannot double count, but they can pay for the same call twice.
- One request for suggestions makes three 105B calls, or six when the first three give nothing usable. The pay-as-you-go limit is 50 calls a minute for everyone, so 8 to 16 requests a minute.
- A saved fix is looked up by the English spelling and the language. Two different names with the same English spelling would share it.
- The private link does not expire.

## 4. Verification & Proof

- `npm run lint`, `npm run typecheck`, `npm run build`: pass. `npm test`: 332 passed, 37 of them for this issue.
- End to end on a local Postgres 16 with the production build and a local stand-in for the Sarvam API that rejects undocumented request shapes. With Odia speech switched off, the first run saved the other results and reported `sarvam_503`; the second run filled in only the missing ones; the third did nothing.
- The migration was applied over the previous schema, then a second time.
- Live run against the real Sarvam API on 27 Dec, with 13 made-up names in all 10 languages. Every call worked:

| Test | Names | Passed the automatic check |
| :--- | :--- | :--- |
| Hear | 13 | 12 |
| Read | 6 (Hindi, Tamil, Odia) | 6 |
| Write | 13 | 8 |
| Say | 13 | 11 |

These numbers only show that the runner works. They are not benchmark results: the "recordings" were Bulbul clips, the letters were clean images and not phone photos, and no name owner checked anything.

What the live run showed:
- Write gave a different name for two items: Subhashree Panda came back as ସୁଭାଷ୍ରୀ ପାଣ୍ଡେ, and Tiruchirappalli as திருச்சிற்றம்பலம்.
- Saaras writes many names in English letters. For Telugu it wrote "Shravani" for "Sravani", so Say failed the automatic check on a spelling difference alone.

Judge page, checked on 27 Dec in Chrome at phone size, with the real Sarvam API and a local database:
- Listened, rejected a name, chose a suggested spelling, approved the others, reloaded in the middle, and uploaded a picture of the letter. The answers, the fix and the Read results were saved correctly.
- One person's link could not read or change another person's names (404).
- The Gap Number was 66.7% for 3 rejected clips, 2 of which had passed the automatic check.
- Suggestions came back for all 10 languages, three each time in 13 tries.

**Not tested yet:** iPhone Safari, real voices, and real photos of a printed letter. No name owner has checked whether the suggested spellings sound better.
