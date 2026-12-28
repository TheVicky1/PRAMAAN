# Issue #18: Volunteer Name Collection

- **Issue:** [#18](https://github.com/TheVicky1/PRAMAAN/issues/18)
- **PR:** [#63](https://github.com/TheVicky1/PRAMAAN/pull/63)
- **Assignee:** Harshita Gupta (`@CodedStars-hub`)
- **Status:** Implemented, awaiting review

---

## 1. What Was Solved
Agnipariksha needs real names from about 25 people. At `/agnipariksha/submit` a volunteer agrees to take part, writes and says up to 12 names and places on their phone, and gets the private link where they later judge how Sarvam says them.

## 2. Files Created & Modified

| File | Purpose |
| :--- | :--- |
| `src/app/agnipariksha/submit/page.tsx` | The page |
| `src/components/agnipariksha/submit/` | `SubmitFlow` and one file per screen; `draft.ts` (rules), `draft-store.ts` (kept on the phone), `sentences.ts` (ten languages) |
| `src/app/api/agnipariksha/submit/route.ts` | `POST /api/agnipariksha/submit`: limits, checks, reply `{ judgePath }` |
| `src/lib/agnipariksha/items.ts`, `submit.ts` | The 12 items and spelling checks; the save |
| `src/lib/agnipariksha/runner.ts` | Exports its list of recording types, so the form accepts exactly what Hear can use |
| `src/components/participate/` | `RecordButton` and `startRecording` take a time limit; `DualTitle`, `call` and `form` are shared |
| `tests/issue-18-submit.test.ts`, `tests/issue-18-submit-ui.test.ts`, `tests/issue-18-dictation.test.ts` | Tests |

## 3. Approach
- **No suggested spelling.** Mayura is what the Write test measures. If people accepted its spelling, Write would score itself.
- **Speak buttons** fill either box with the browser's own voice typing (`dictation.ts`, `SpeakField.tsx`), never Saaras, because Hear is scored against these spellings. People are told to check every letter, and the consent page says the browser's maker may receive what they say.
- **What people say** is "My home town: Madurai", not "I am from Madurai". Many languages add an ending to a name inside a sentence, and Hear would mark a right answer wrong. A test checks every sentence with the runner's own `containsName`.
- **Consent:** three empty boxes. Taking part (18 or older) is required. Publishing names and publishing recordings are separate and optional.
- **Only the full name is required.** A started item needs both spellings and a recording, or it can be removed.
- **One request at the end.** The volunteer and all items are written in one SQL statement, so nobody is half saved.
- **Sending twice is safe.** The page makes a random key, and the server derives the volunteer id from it with `AUTH_SECRET`. The same key replaces the same answers and returns the same link.
- **Unsent answers stay on the phone** (IndexedDB) for 24 hours.

## 4. Fallbacks, Fixes & Edge Cases
1. **Closed tab or phone call:** the page offers to go on from the same item. It shows no names first, in case someone else holds the phone.
2. **Lost reply:** "Send again" returns the same link.
3. **Storage blocked:** the page works, but a closed tab loses the answers.
4. **Changed language:** a warning, then only the English spellings are kept.
5. **Privacy:** four or more digits in a row are refused, even with spaces between them. Errors and logs never repeat a name.
6. **Found in review:** taking back a permission after a test had run was ignored. A permission can now always be taken back. Spellings and recordings stay frozen once a test has run.
7. **Found in review:** an old tab could bring back answers that were already sent. Sent and deleted answers are now remembered by key and refused in every tab.
8. **Found in review:** deleting a volunteer left their accepted respelling behind. See the next section.
9. **Junk uploads:** the page is public and recordings go into the database. All recordings of one person can be 2 MB together, and everyone together can send 200 times a day. Refused and failed requests are not counted. The count is in memory, so a restart sets it back to zero.
10. **No voice typing:** the Speak buttons are hidden where the browser has none. If it is blocked, fails, hears nothing or writes the wrong script, a message says so and typing still works.

## 5. Downstream Usage Notes
- **Removing a person** (their id is in their private link, after `t=` and before the dot). Delete the fixes first, because the link to them is lost with the volunteer:

  ```sql
  BEGIN;
  DELETE FROM pronunciation_fixes WHERE source_result_id IN (
    SELECT r.id FROM agnipariksha_results r
    JOIN agnipariksha_items i ON i.id = r.item_id
    WHERE i.volunteer_id = '<id>');
  DELETE FROM agnipariksha_volunteers WHERE id = '<id>';
  COMMIT;
  ```
- **#22:** run the batch after volunteers have sent their names, then ask them to open their link again.
- **#23:** nothing serves recordings publicly today. A route that does must check `consent_publish_audio` and skip `parent_name` and `address`, which this page promises never to publish.
- `AUTH_SECRET` must not change while volunteers are taking part, or their links stop working.

## 6. Verification
- `npm run lint`: 0 errors
- `npm run typecheck`: 0 errors
- `npm test`: 34 files, 564 tests passed (on `main` with #17 merged)
- `npm run build`: succeeded (before the Speak buttons were added)
- Speak buttons: checked at phone size with simulated voice typing, not a real voice.
- Browser (Chromium phone size, fake microphone, production build, real Postgres, simulated Sarvam): full submission, closed tab, lost reply, two tabs, clearing, changed language, blocked microphone, blocked storage. No sideways scroll at 320, 768 and 1440px.
- Mahak's batch ran on the submitted names, and the private link opened. With both boxes empty, no name appeared on the scoreboard, in the stats or in the report.
- The #17 participant recorder shares this code. Checked again in a phone-size browser with a simulated microphone: record and stop, the automatic stop at 28 seconds, and a blocked microphone.
- **Not tested:** real Sarvam, Safari and physical phones.
- **To do:** a speaker of each language should check `sentences.ts` before volunteers start.
- Screenshots: `docs/Harshita/screenshots/issue-18/`
