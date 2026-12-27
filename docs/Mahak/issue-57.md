# Issue #57: Naam Yatra, send your name across India

It adds a new front door to Agnipariksha. This PR covers the journey and the page.

## 1. What Was Solved

One Indian name can be written in many ways, and a computer that compares letters may see different people. This page lets anyone see that happen to their own name.

- `/yatra` sends a name from Delhi to six cities and back.
- At each stop the name is written in the local script, spoken aloud, and written back in English letters.
- The page marks every stop where the spelling changed, and lists all the spellings at the end.

## 2. Approach & How It Was Solved

`POST /api/yatra/stop` does one stop: English to the local script, back to English, and a voice clip. The page calls it once per stop and sends on the spelling it got back. The next stop loads while the current one is being spoken.

Key files:
- `src/lib/yatra/stops.ts`: the route. The order is geographic. It was not picked to give the most changes.
- `src/lib/yatra/engine.ts`: the Sarvam calls for one stop, and the memory cache.
- `src/lib/yatra/names.ts`: which names we accept, and how different spellings are counted.
- `src/components/yatra/`: the page, the route drawing and the station boards.

The drawing is a railway route with no borders, so it is not a map of India and cannot show a wrong one.

`synthesizeSpeech` takes an optional `model`. Existing callers do not change.

## 3. Fallbacks & Edge Cases

- A stop that fails shows an error and a "Continue the journey" button. The stops already done are kept.
- If only the voice fails, the journey goes on without sound for that stop.
- If Sarvam sends no text back, the stop counts as failed. We never show it as "no change".
- If Sarvam's English spelling has a stray comma or digit, we drop it before the next stop. If it is not a name in English letters, the stop counts as failed.
- Limits: 60 stops per visitor in 10 minutes. For everyone together: 15 stops a minute and 3,000 a day. A stop we still have in memory does not use the shared limits.
- When the minute is full, the page says so, waits and goes on by itself.
- We do not save names to the database. Recent results stay in server memory only.

Known limits:
- Sarvam allows 60 script conversions a minute for the whole project, and making a badge uses the same limit. 15 stops use 30 of them, so half stays free. This means only 2 to 3 new journeys can run per minute.
- The limits are kept in memory, so they are per server and start again after a restart.
- The same name can end differently on another day.
- Names must be typed in English letters.
- This is a demo of the problem, not a score. The scoreboard numbers come from the four name tests.

### Credits

Sarvam's price list on 27 Dec 2026, pay as you go, without GST: transliteration and Bulbul v4 Flash both cost ₹2 per 1,000 characters.

| | Characters | Cost |
| :--- | ---: | ---: |
| One journey, 18-letter name | about 330 | about ₹0.70 |
| 500 journeys, the daily limit | about 165,000 | about ₹330 |

A longer name costs more. These numbers are worked out from the price list, not read from a bill. A different voice model can have another price. To spend less before the demo, lower `EVERYONE.limit` in `src/app/api/yatra/stop/route.ts`.

## 4. Verification & Proof

- `npm run lint`, `npm run typecheck`, `npm run build`: pass. `npm test`: 341 passed, 21 of them new.
- Full journeys in Chrome with the real Sarvam API at 1280x800 and 390x844, with made-up names.
- Internet cut in the middle of a journey: the error showed, the finished stops stayed, and the journey continued to the end.

Not tested yet: a real phone, and people who read these scripts checking the results.

| Start | Back home | On a phone |
| :--- | :--- | :--- |
| ![start](screenshots/naam-yatra/start.jpeg) | ![home](screenshots/naam-yatra/home.jpeg) | ![phone](screenshots/naam-yatra/phone.jpeg) |

## 5. The Owner's Answer

Only the owner can say if a spelling is really their name, so the end of the journey asks two things:

1. Where did it stop being your name?
2. Which of these spellings do you really use?

The page then shows a preview: one person, with the "Also written as" spellings they chose. It is not an ID card or legal proof. Made-up sample names skip these questions, because nobody owns them.

If the person agrees, `POST /api/yatra/answer` saves one row in `yatra_answers`: how many spellings were seen, how many are theirs, which stops changed the name, and where it broke. The name and its spellings are never sent or saved. The route refuses any extra field.

- Run `npm run db:migrate` once before using it. It only adds a table.
- If saving fails, the page says so and the person can try again.
- After an answer is counted it is locked, so one journey is counted once.
- Limit: 10 answers per visitor in 10 minutes.

Not done yet: the chosen spellings are not saved on a real PRAMAAN card. That needs a new card field.

| Where it broke | Which are yours | One person |
| :--- | :--- | :--- |
| ![questions](screenshots/naam-yatra/questions.jpeg) | ![spellings](screenshots/naam-yatra/spellings.jpeg) | ![one person](screenshots/naam-yatra/one-person.jpeg) |

## 6. Saved Journeys

Six made-up names have a recorded journey in `public/yatra/`, with the sound of every stop. They need no Sarvam call, so they play when Sarvam is slow, full or switched off. After the file has loaded, they need no internet either.

- The page says that it is a saved journey, on which day it was recorded, and that the name is made up.
- `npm run yatra:record -- "Made-up Name"` records a new one through the running app. It needs `ffmpeg`. Then add the name to `SAVED_NAMES` in `src/lib/yatra/saved.ts`.
- Each name was recorded once and saved as Sarvam answered. One name was replaced, because it turned into the name of a real, well-known person. Check for this every time.
- One of the six names came home unchanged. We keep it, because a name can change but does not always change.

Found while recording: for "Sumitra", Sarvam puts four Bengali letters inside the Kannada spelling (`ಸುಮিত্রಾ`). It did the same in 3 of 3 direct calls on 27 Dec 2026. We show it as it came.

| The saved names | A saved journey |
| :--- | :--- |
| ![saved names](screenshots/naam-yatra/saved-list.jpeg) | ![saved journey](screenshots/naam-yatra/saved-journey.jpeg) |
