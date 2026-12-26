# Naam Yatra: send your name across India

This work has no issue number yet. It adds a new front door to Agnipariksha. This PR covers the journey and the page.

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
- Limits: 60 stops per visitor in 10 minutes, and 3,000 stops a day for everyone.
- We do not save names to the database. Recent results stay in server memory only.

Known limits:
- Sarvam allows 60 script conversions a minute and one journey needs 12, so about 5 new journeys can run per minute.
- The same name can end differently on another day.
- Names must be typed in English letters.
- This is a demo of the problem, not a score. The scoreboard numbers come from the four name tests.

## 4. Verification & Proof

- `npm run lint`, `npm run typecheck`, `npm run build`: pass. `npm test`: 335 passed, 15 of them new.
- Full journeys in Chrome with the real Sarvam API at 1280x800 and 390x844, with made-up names.
- Internet cut in the middle of a journey: the error showed, the finished stops stayed, and the journey continued to the end.

Not tested yet: a real phone, and people who read these scripts checking the results.

| Start | Back home | On a phone |
| :--- | :--- | :--- |
| ![start](screenshots/naam-yatra/start.jpeg) | ![home](screenshots/naam-yatra/home.jpeg) | ![phone](screenshots/naam-yatra/phone.jpeg) |
