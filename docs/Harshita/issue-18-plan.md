# Issue #18: Volunteer Name Collection, Implementation Plan

**Goal:** A volunteer opens `/agnipariksha/submit` on their phone, agrees to what we may publish, gives about 12 names and places (English spelling, own-script spelling, a short recording), and leaves with the private link where they later judge how Sarvam says them.

**Architecture:** One client component walks through consent, items, and a final send. Answers stay on the phone until the end. `POST /api/agnipariksha/submit` checks everything and writes the volunteer and all items in one SQL statement. No schema change: the columns came with #22.

**Spec:** issue #18 with Abhinav's and Mahak's comments, `docs/Mahak/issue-22.md`, `issue-23.md`, `PRD.md` half B, `DATA_MODEL.md` 4 and 5, `SECURITY_PRIVACY.md` 6.

**Branch:** `feat/agnipariksha-submit`, from `main` once #17 (PR #62) is merged. It reuses the #17 recorder and request code. Harshita commits and raises the PR.

## What the answers are used for

| Test | Uses | So this form must |
| :--- | :--- | :--- |
| Hear | Recording, and both spellings | Get a clear recording with the name unchanged inside the sentence |
| Read | Own-script spelling | Get the spelling right. The letter photo comes later, from the private link |
| Write | English spelling in, own-script spelling as the right answer | **Never suggest a spelling made by Mayura** |
| Say | Own-script spelling | Give the person the link to judge the clip |

## Decisions

| Question | Decision | Why |
| :--- | :--- | :--- |
| Suggest the own-script spelling? | No. The person types it, and the page explains how to switch keyboards | Mayura is what we test. If people accept its spelling, Write scores itself 100% |
| What to say | A short sentence per item and language that leaves the name unchanged, such as "என் ஊர்: மதுரை" | "I am from Madurai" changes the word in many languages ("மதுரையிலிருந்து"), and Hear would mark a correct answer wrong |
| Items | 12: full name, first name, surname, mother's name, father's name, home town, home district, college, school, area, street, city | Matches the "about 12" in the issue, using only the six stored types |
| Required | Full name with both spellings and a recording. Everything else can be skipped, but a started item must be complete | Someone without a surname, or who won't share a parent's name, can still help |
| Address | Area, street and city as separate names. No house number or PIN. Four digits in a row are refused | We test place names and don't need to know where someone lives |
| Recording | 15 seconds at most, with play back and record again | One sentence is enough. All 12 stay near 3 MB |
| Sending | Everything in one request at the end | No half-finished volunteers, and nothing is stored before the person presses Send |
| Losing progress | Answers and recordings are kept in the phone's own storage (IndexedDB), deleted after sending, with "Clear my answers", and ignored after 24 hours | 12 recordings take about 8 minutes, and a phone call can close the tab |
| Sending twice | The page makes one random key. The server derives the volunteer id from it with `AUTH_SECRET`, so a retry returns the same link | A client-chosen id would let someone ask for another person's private link |
| Consent | Three boxes, all empty. Required: "I am 18 or older and agree to take part". Optional and separate: publish my names; publish my recordings | Matches the two columns, default false |
| Parents | A line above those items: "Only add them if they are happy with it. We never publish them." | #23 already leaves out `parent_name` and `address` |
| Removing data | The page says to ask the person who invited them. Deleting the volunteer row removes everything | A self-service delete button is a good later addition to Mahak's private page |

## Screens

```
1 Before you start      2 One item at a time       3 Check and send      4 Thank you
+------------------+    +---------------------+    +-----------------+   +------------------+
| What this is,    |    | 3 of 12             |    | 9 names ready   |   | Your private link|
| 8 minutes        |    | Your mother's name  |    | full name  Edit |   | [Copy] [Share]   |
| Language [10]    |    | In English letters  |    | mother     Edit |   | Come back later  |
| [ ] 18+, agree   |    | In Tamil script     |    | surname skipped |   | to hear them     |
| [ ] publish names|    | Say: "..."  ( mic ) |    | what is public: |   |                  |
| [ ] publish audio|    | [Next] Skip  Back   |    | names no        |   | Add another      |
| [Start]          |    +---------------------+    | [Send]          |   | person           |
+------------------+                               +-----------------+   +------------------+
```

The sentence to say and the main buttons are in the person's language with English beneath, like #17. Look: the shared yellow header and border, `font-native`, `.hand-drawn`.

## Files

| File | Responsibility |
| :--- | :--- |
| `src/app/agnipariksha/submit/page.tsx` | Page and metadata |
| `src/components/agnipariksha/submit/SubmitFlow.tsx`, `ConsentStep.tsx`, `ItemStep.tsx`, `ReviewStep.tsx`, `DoneStep.tsx` | The screens |
| `src/components/agnipariksha/submit/sentences.ts` | What to say, for each item in ten languages |
| `src/components/agnipariksha/submit/draft-store.ts` | Save, load and clear the answers on the phone |
| `src/lib/agnipariksha/items.ts` | The 12 items and their stored types; checks shared by page and server |
| `src/lib/agnipariksha/submit.ts` | Volunteer id from the key; the single insert |
| `src/app/api/agnipariksha/submit/route.ts` | Limits, checks, reply `{ judgePath }` |
| `src/components/participate/recorder.ts`, `RecordButton.tsx` (modify) | A time limit and labels as options |
| `src/components/agnipariksha/Scoreboard.tsx` (modify, ask Mahak) | "Add your name" link. Only the footer links here today |
| `tests/issue-18-submit.test.ts`, `tests/issue-18-submit-ui.test.ts` | Tests |
| `docs/Harshita/issue-18.md` | Log, in Harshita's folder as Vicky asked. The issue body still says Mahak's |

## Request

`POST /api/agnipariksha/submit`, multipart:
- `answers`: JSON `{ key, languageCode, agreed: true, consentPublishName, consentPublishAudio, items: [{ slot, expectedEn, expectedNative }] }`
- `audio_<slot>`: one recording per item

Replies: 201 `{ judgePath }`; the same for a repeat with the same key. Errors use the shared `{ error, code }` shape: 400, 411, 413, 415, 422 (names the item), 429 with `Retry-After`, 500.

## Tasks

### 1. Items, checks and saving
- `VOLUNTEER_ITEMS: { slot, itemType, title }[]`; `itemProblem({ slot, expectedEn, expectedNative }, languageCode): string | null`, used by page and server.
- `volunteerIdFor(key): string`; `saveSubmission(input): Promise<string>` returns the volunteer id. One statement inserts the volunteer and, through `unnest`, all items, or nothing.
- Route limits: 10 a minute per address, 1 MB per recording, 5 MB in all, the recording types Hear accepts.
- Tests: consent is false unless exactly `true`; `agreed` is required; wrong script, digits, unknown or repeated slot, missing recording, oversized or wrong type refused with nothing written; the same key twice makes one volunteer; a different key can't reach an existing link; errors never repeat names.

### 2. Recorder options
- `startRecording(onProgress, signal, maxMs = MAX_RECORDING_MS)`. All #17 tests stay as they are.

### 3. Screens
- Consent, items, review, thank you. Back never loses anything. Changing the language after starting asks first, because the own-script answers would be wrong.
- Every sentence is tested to contain the name exactly as typed, using the runner's own `containsName`.

### 4. Answers kept on the phone
- Tests: restored after a reload, deleted after sending, ignored after 24 hours, and the page still works when storage is blocked.

### 5. Prove it
- Real Postgres: submit, then run Mahak's batch with simulated Sarvam, open the private link, judge a name. Check the scoreboard, stats and report for a volunteer with both boxes empty: no name, no recording.
- 320, 390, 768 and 1440px, keyboard, blocked microphone, lost connection while sending. Full checks, build, independent review, log, screenshots.

## Review focus

1. The connection drops after the server saved: "Send again" gives the same link, not a second volunteer.
2. A tab closed at item 9 opens again at item 9 with its recordings.
3. The keyboard writes Hindi while Marathi is chosen: accepted, because both use Devanagari.
4. Two friends use one phone: the second never sees the first one's answers or link.
5. Several friends on one college network send at the same moment.

## Not testable on this computer

Real voices, iPhone keyboards and iPhone Safari. A speaker of each language should check `sentences.ts` before volunteers start.

## Timing

The code must be live well before the freeze (29 Dec, 6 PM IST). Volunteers need time to answer, Mahak has to run the batch, and then the same people come back to judge. Aim to send the link to friends and family on 27 December.
