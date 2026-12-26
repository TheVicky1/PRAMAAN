# Issue #17: Participant Voice & Document Flow, Implementation Plan

**Goal:** Someone opens a shared link on their phone, speaks or uploads a letter, hears their details read back, fixes mistakes, and sends the badge to the organiser. No login.

**Architecture:** `/participate/[eventId]` is a server page that loads the event and hands it to one client component that moves through the steps. It uses the existing voice and document routes. A signed draft and one new route, `POST /api/cards/confirm`, save the card only after the person agrees.

**Spec:** GitHub issues #17, #12 and #13 with comments, `docs/archive/DESIGN.md` 2B, `PRD.md`, `SECURITY_PRIVACY.md`, `SYSTEM_DESIGN.md` 2 and 3.

**Branch:** `feat/participant-flow`, created after #16 is committed, because it uses #16's badge, language setting and QR work. Harshita makes every commit and raises the PR.

## What is missing today

1. **No route saves a voice card.** `voice-intake` returns a draft and stops.
2. **The document route saves too early.** The card reaches the organiser before the person has seen it, and a wrong one can't be taken back.
3. **`/participate/demo` is a 404.** The website links to it in several places.

## Decisions

| Question | Decision | Why |
| :--- | :--- | :--- |
| Saving | Intake routes return a signed `draftToken`; `POST /api/cards/confirm` saves it | Abhinav's proposal on #12 and #13. A changed draft or a dropped warning is refused |
| Pressing twice, or a lost reply | The card id is chosen inside the token and kept through corrections | Confirming again returns the same card, never a second one |
| Documents | `doc-intake` stops saving and returns a draft, token and read-back | Both paths then share the same check, correct and confirm steps |
| Follow-up question | Answered by voice through `voice-correct` | Suggested on #17, needs no new route |
| Typing | "Fix by typing" for the name and details; the card is flagged with what was typed | Voice can't fix only the native spelling (`issue-12.md`), and some rooms are too noisy |
| Recording length | Aim for 20 s, stop at 28 s | Sarvam refuses clips over 30 s |
| Event language | If the organiser fixed one, skip the language step | Uses the #16 setting |
| Warnings | The person sees "being checked", never the flag reasons | `flagReasons` are for the organiser |
| Return visits | Only the card id is kept on the phone, per event, with "Make another badge" | The status survives closing the tab, and a shared phone still works |
| Demo | `/participate/demo` redirects to `DEMO_EVENT_ID`; without it, a page explains the demo is not set up | Create the event once in the dashboard; no seed data |
| Voice cloning | Not in this issue | It has no holder check or stored consent yet (`issue-14.md`) |
| Card download and sharing | #21 | This page shows the approved badge and leaves room for them |

## Steps on the phone

```
1 Language        2 Speak or upload     3 Check                4 Sent
+-------------+   +----------------+    +------------------+   +-----------------+
| Event, logo |   | Say your name, |    | [badge drawing]  |   | [badge drawing] |
| हिन्दी  தமிழ்  |   | college, role  |    | > Hear it again  |   | Waiting for the |
| తెలుగు ಕನ್ನಡ |   |   ( mic )      |    | Role is missing  |   | organiser       |
| ... 10      |   |  0:07 / 0:20   |    | [Looks good]     |   |  -> Approved    |
|             |   | Upload letter  |    | [Speak a fix]    |   | Make another    |
+-------------+   +----------------+    +------------------+   +-----------------+
```

The main instructions and buttons appear in the chosen language with English beneath. A speaker of each language should check them before the demo.

## Files

| File | Responsibility |
| :--- | :--- |
| `src/lib/intake/draft-token.ts` | Sign and read a draft: event, card id, draft, match score, flag reasons, 2 hour expiry |
| `src/app/api/cards/confirm/route.ts` | Save a confirmed draft as `pending` or `flagged` |
| `src/lib/intake/voice-pipeline.ts`, `src/app/api/voice-correct/route.ts` (modify) | Return and accept `draftToken` |
| `src/lib/intake/doc-intake.ts` (modify) | Return a draft, token and read-back instead of saving |
| `src/types/pramaan.ts` (modify) | `draftToken`, `ConfirmCardRequest`, `ConfirmCardResponse`, document response |
| `src/app/participate/layout.tsx`, `[eventId]/page.tsx`, `demo/page.tsx` | Page frame, event loading, demo redirect |
| `src/components/participate/ParticipantFlow.tsx`, `flow.ts` | Steps, and the rules for moving between them |
| `LanguageStep.tsx`, `SpeakStep.tsx`, `CheckStep.tsx`, `SentStep.tsx` | One screen each |
| `recorder.ts` | Microphone, format choice, timer, stop, errors |
| `participate-api.ts`, `phrases.ts` | API calls with safe errors; the short phrases in 10 languages |
| `src/components/organiser/BadgePreview.tsx` (modify) | Accept a real person as well as the sample |
| `tests/issue-17-confirm.test.ts`, `tests/issue-17-participate.test.ts` | Tests |
| `docs/Harshita/issue-17.md` | Required log |

## Tasks

### 1. Signed draft and save route
- `signDraft(payload): string`, `readDraft(token): DraftPayload | null`. Signed with `AUTH_SECRET` under its own prefix, so an organiser session token can't be used as a draft or the reverse.
- `POST /api/cards/confirm {eventId, draftToken, edits?}` returns `{cardId, status}`. Rate limited by address. The name is required. Missing details and typed changes become flag reasons.
- Tests: tampered, expired and wrong-event tokens refused; the same token twice makes one card; flag reasons survive; typed native name must be in the right script; government ID words in typed values are flagged.

### 2. Connect the intake routes
- `voice-intake`: adds `draftToken`. `voice-correct`: takes `draftToken`, works from the draft inside it, and carries warnings forward. If a document's name is changed by voice, the old match score is dropped and the card is flagged.
- `doc-intake`: no database insert. Existing #12 and #13 tests are updated only where the response changes; every other expectation stays.

### 3. Recorder
- WebM on Chrome and Android, MP4 on iPhone. Tap to start, tap to stop, visible timer and sound level.
- Tests: format choice; stops at 28 s; microphone released on stop, error and leaving the page; permission denied, no microphone, silent and too-short recordings each get their own message.

### 4. Screens
- Read-back plays by itself. iPhones block sound that starts late, so the tap that stops the recording also unlocks the player. If it is still blocked, a large Play button shows, with the text always visible.
- Every failure keeps what the person already has. A failed upload can be sent again without recording again.

### 5. Status and demo
- Check `GET /api/verify/[cardId]` every 10 s while the page is visible, until approved or revoked.
- `/participate/demo`, and `DEMO_EVENT_ID` in `.env.example`.

### 6. Prove it
- Full checks and production build. Browser run with a fake microphone and simulated Sarvam replies against a real Postgres: speak, correct, confirm, approve in the #16 queue, see "Approved" on the phone. Then the same with a document.
- Sizes 320, 390, 768 and 1440px, keyboard, reduced motion. Independent review, issue log, screenshots.

## Review focus

1. A slow network and a second tap on "Looks good" creates one card.
2. Locking the phone or taking a call mid-recording ends cleanly with a clear way to retry.
3. An old recording's reply arriving after a new one started is ignored.
4. A whole college behind one network address hits the limit of 20 a minute: the page says how long to wait and keeps the recording.
5. The event is deleted, or the token expires, while someone is on the page.

## Not testable on this computer

Real speech and document reading need `SARVAM_API_KEY`. Phones only allow the microphone on `https`, so a real phone test needs the deployed site.
