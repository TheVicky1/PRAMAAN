# Issue #22: Agnipariksha runner and owner judgment

This file covers the first of two PRs: the runner. The judge page, the respelling proposer and the Gap Number follow in the second PR.

## 1. What Was Solved

- `POST /api/agnipariksha/run` runs Hear, Write and Say for items that have no result yet.
- `POST /api/agnipariksha/read` checks a photo of a volunteer's printed letter for the Read step.
- `npm run agnipariksha:run` loops the batches within Sarvam's rate limits.
- All four steps save to `agnipariksha_results`.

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

Schema: `audio_data` and `audio_mime` on items (the owner's recording) and on results (the Say clip), `round_trip_output` on results, and a unique index on `(item_id, step)`.

Access: the run route needs `AGNIPARIKSHA_RUN_KEY`, because organiser signup is open and each run spends credits. The read route needs the volunteer's private link.

## 3. Fallbacks & Edge Cases

- A failed Sarvam call writes no row. The item stays pending and the next run tries it again.
- A silent recording is reported, not counted as a Hear failure.
- `transliterateName` returns its input when Sarvam sends no text. That is treated as a failed call.
- A name missing from the letter photo is counted as a failure only after the volunteer confirms the whole letter is visible.
- The script stops when a whole batch fails (bad key, no credits, outage).
- The letter photo is not stored by us. Sarvam keeps Document AI job data for 8 days.

Known limits:
- The check is strict about spelling variants that sound the same (पंडा and पण्डा). This can lower the automatic pass rates.
- Two runs started at the same moment cannot double count, but they can pay for the same call twice.

## 4. Verification & Proof

- `npm run lint`, `npm run typecheck`, `npm run build`: pass. `npm test`: 64 passed, 19 of them new.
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
