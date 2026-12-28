# Issue #17: Participant Voice & Document Flow

- **Issue:** [#17](https://github.com/TheVicky1/PRAMAAN/issues/17)
- **PR:** [#62](https://github.com/TheVicky1/PRAMAAN/pull/62)
- **Assignee:** Harshita Gupta (`@CodedStars-hub`)
- **Status:** Implemented, awaiting review

---

## 1. Objective & Context
The page behind an organiser's shared link. On a phone and without a login, a person chooses a language, speaks or uploads a letter, hears their details read back, fixes them and sends the badge to the organiser. Before this issue, nothing saved a voice card, and an uploaded letter was saved before its holder had seen it.

## 2. Files Created & Modified

| File | Purpose |
| :--- | :--- |
| `src/app/participate/` | Layout, event page, "link not found", error page, demo page |
| `src/components/participate/ParticipantFlow.tsx`, `flow.ts` | The steps, and the draft kept on the phone |
| `LanguageStep.tsx`, `SpeakStep.tsx`, `CheckStep.tsx`, `TypeForm.tsx`, `SentStep.tsx` | One screen each |
| `RecordButton.tsx`, `recorder.ts` | Recording: format, timer, sound level, limits, error messages |
| `LetterUpload.tsx`, `letter.ts` | File picker; phone photos are redrawn as JPEG when needed |
| `use-player.ts`, `use-request.ts`, `participate-api.ts` | Read-back sound, one request at a time, safe error messages |
| `phrases.ts`, `ui.tsx`, `Frame.tsx` | Main instructions in ten languages, shared pieces, page frame |
| `src/app/api/cards/confirm/route.ts` | `POST /api/cards/confirm`: saves a badge its holder has checked |
| `src/lib/intake/draft-token.ts`, `confirm.ts`, `save-card.ts` | Signed draft, typed changes and organiser notes, the card insert |
| `src/lib/events/public-event.ts` | The event details a participant may see |
| `src/lib/intake/voice-pipeline.ts`, `doc-intake.ts`, `src/app/api/voice-correct/route.ts`, `doc-intake/route.ts` | Return and accept the signed draft; `doc-intake` no longer saves |
| `src/types/pramaan.ts` | `draftToken`, `ConfirmCardRequest`, `ConfirmCardResponse`, new document response |
| `src/components/organiser/BadgePreview.tsx` | Optional `holder`, to draw a real person's badge |
| `.env.example`, `docs/archive/DEPLOYMENT.md` | `DEMO_EVENT_ID` |
| `tests/issue-17-confirm.test.ts`, `tests/issue-17-participate.test.ts` | New tests. The #12 and #13 tests changed only where responses changed |

## 3. Architecture & Implementation Details
- **Signed draft:** the intake routes return the draft and a `draftToken`, an HMAC over the event, card id, details, match score and organiser notes. It lasts two hours. It uses `AUTH_SECRET` with its own prefix, so it can't stand in for an organiser session.
- **Saving:** `POST /api/cards/confirm {eventId, draftToken, edits?}` returns `{cardId, status, sentEarlier}`. The card id is inside the token, so confirming twice saves one card. A saved card is never changed, so an organiser can't approve something they had not read.
- **Typed changes:** allowed for the names and the event's details. Each one flags the card with what was typed. `voice-correct` also takes `edits`, so a spoken correction starts from the badge on screen.
- **Letter after voice:** adding a letter to a spoken draft sends both, so Prism compares the two names.
- **Status:** the phone keeps only the card id and asks `GET /api/verify/[cardId]` every 10 seconds while the page is visible, until the organiser decides.
- **Demo:** `/participate/demo` redirects to `DEMO_EVENT_ID`. Without it, the page says the demo is not open yet.

## 4. Fallbacks, Fixes & Edge Cases
1. **Microphone:** blocked, missing, busy, unsupported, silent and too short each have their own message. Recording stops at 28 seconds, below Sarvam's limit of 30.
2. **Locked phone or incoming call:** the recording ends and what was said so far is used.
3. **Sound blocked by the phone:** the read-back is unlocked by the recording tap. If it still can't start, "Hear it" plays it.
4. **Failed or slow requests:** "Send again" reuses the same recording. It is offered only when sending the same thing again can work.
5. **Found in review:** "Send again" could send the details from before a typed fix. It now disappears as soon as the badge is being changed.
6. **Found in review:** a spoken correction ignored typed changes, so the read-back said the old name. Typed changes now go to the server with the recording.
7. **Confirming again with other details:** the first version stays, and the page says so.
8. **Government ID words** in the details flag the card.
9. **Expired draft, deleted event or deleted card:** the page offers a new start.

## 5. Downstream Usage Notes
- **#12 and #13:** `doc-intake` now answers 200 with a draft, not 201 with a `cardId`. Its response still includes `flagReasons`. This page never shows them, but someone inspecting the network traffic could read them.
- **#21:** the approved badge is drawn with `<BadgePreview event issuerName holder />` in `SentStep.tsx`. Download and share buttons belong there. Captions are in the `voice-intake` response but are not saved.
- **#14:** the token could prove who holds a card, which voice cloning needs.
- **#20:** create the demo event in the dashboard and set `DEMO_EVENT_ID` to make the website's demo links work.

## 6. Verification & Proof
- `npm run lint`: 0 errors
- `npm run typecheck`: 0 errors
- `npm test`: 31 files, 505 tests passed (on `main` with #16 merged)
- `npm run build`: succeeded
- Browser check (Chromium with a fake microphone, production build, real Postgres, simulated Sarvam): speak, retry after a failure, correct by voice and by typing, double tap, confirm, approve, "approved" on the phone; the same with a letter, and with both. No sideways scroll at 320, 768 and 1440px.
- **Not tested:** real Sarvam speech and document reading (no key locally), Safari, and physical phones. Phones allow the microphone only on `https`.
- **To do:** a speaker of each language should check `phrases.ts`.
- Screenshots: `docs/Harshita/screenshots/issue-17/`
