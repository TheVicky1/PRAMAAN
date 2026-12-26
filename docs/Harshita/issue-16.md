# Issue #16: Organiser Dashboard, Event Studio & Review Queue

- **Issue:** [#16](https://github.com/TheVicky1/PRAMAAN/issues/16)
- **PR:** to be added
- **Assignee:** Harshita Gupta (`@CodedStars-hub`)
- **Status:** Implemented, awaiting review

---

## 1. Objective & Context
Gives organisers a place to sign in, describe a badge in one line, share a link with participants, and approve or revoke the cards that come in. It is the screen for the auth, events and cards APIs from #10.

## 2. Files Created & Modified

| File | Purpose |
| :--- | :--- |
| `src/app/app/organiser/page.tsx` | Sign in, or the list of events |
| `src/app/app/organiser/events/new/page.tsx` | New event |
| `src/app/app/organiser/events/[eventId]/page.tsx` | Share link and review queue for one event |
| `src/app/app/organiser/error.tsx` | Shown when the server or database can't be reached |
| `src/components/organiser/AuthPanel.tsx`, `EventList.tsx` | Sign in and register; events with the number of cards to check |
| `src/components/organiser/EventStudio.tsx`, `DesignPicker.tsx`, `DetailPicker.tsx`, `LogoPicker.tsx`, `BadgePreview.tsx`, `badge-designs.ts`, `badge-colors.ts` | Event form, design and detail choices, logo upload, live badge preview, readable text colour |
| `src/components/organiser/ShareLink.tsx` | Participant link with copy and QR download |
| `src/components/organiser/ReviewQueue.tsx`, `review-model.ts` | Flagged, Pending, Valid and Revoked tabs with their actions |
| `src/components/organiser/organiser-api.ts`, `ui.tsx` | API client with safe error messages; shared form pieces |
| `src/components/app/QrCode.tsx` | QR code as SVG or PNG, reusable in #21 |
| `src/app/api/events/preview/route.ts` | `POST /api/events/preview`: designs a badge without saving an event |
| `src/app/api/events/route.ts` | Accepts the previewed `themeConfig` and uploaded logos |
| `src/lib/events/` | Theme generation (moved out of the events route), logo rules, participant link |
| `src/lib/languages.ts`, `LanguageShowcase.tsx` | `htmlLang` moved to a shared file |
| `src/types/pramaan.ts` | `EventThemeConfig`: three more badge styles, optional `language` and `hostName` |
| `package.json` | Adds `uqr` (MIT, no dependencies) for QR codes |
| `tests/issue-16-events-api.test.ts`, `tests/issue-16-organiser.test.ts` | API and interface tests |

## 3. Architecture & Implementation Details
- **Live preview:** organisers pick one of eight designs, change its two colours, choose the language, add the college name and choose up to five details. The badge redraws as they go, and what they see is what gets saved.
- **One-line description:** `POST /api/events/preview` takes `{ name, prompt }` and returns `{ themeConfig, generated }`. It needs a session, runs the government ID guard and allows 10 requests a minute per organiser. The result fills in the design and details, which can still be changed.
- **Language:** a fixed language is saved as `themeConfig.language`. Without it, each badge uses its holder's own language.
- **Logos:** shrunk in the browser to 256px at most and saved with the event as a data URL, because the project has no file storage. PNG, JPEG and WebP only. A web address also works.
- **Access:** pages check the session on the server. Another organiser's event returns the same 404 as a missing one.
- **Review queue:** opens on Flagged when there is something flagged, otherwise on Pending. It refreshes every 15 seconds while the tab is visible. Expired cards sit under Revoked with an "Expired" label.
- **Name match:** uses the same bands as `classifyPrismBand`: 80% and up match, 40% to 79% may differ, below 40% differ.

## 4. Fallbacks, Fixes & Edge Cases
1. **AI not reachable:** the chosen design stays as it was and the page says so. The ready-made designs need no AI.
2. **Double clicks:** one request per card, and one event per click on Create event.
3. **Session ends while typing:** the text stays, with a link to sign in from a new tab.
4. **Server faults:** database text and HTML error pages are never shown.
5. **Refresh while reviewing:** the open tab never switches by itself and rows stay in place, with new cards added at the end, so a click can't land on another person's card. A refresh that started before an approval can't undo it on screen.
6. **Pale colours:** badge text switches between ink and white, whichever has more contrast.
7. **Clipboard blocked:** the link is selected so it can be copied by hand.
8. **QR quiet zone:** the first version had 2 modules of white space and the downloaded file did not scan in OpenCV. It now has the standard 4 and scans at 300, 500 and 1000px.
9. **Government ID fields from the AI:** the AI can name a field "Aadhaar number" even when the description avoids the word, so its answer goes through the guard too.
10. **Accidental create:** events can't be edited, so pressing Enter in a field never creates one.
11. **Sign in before the page is ready:** the button waits for JavaScript and the form uses `POST`, so a password can't end up in the address bar.
12. **Database outage:** "Try again" asks the server again, and works once the database is back.

## 5. Downstream Usage Notes
- **#17 (participant page):** shared links go to `/participate/[eventId]`, which shows the 404 page until #17 lands. If `themeConfig.language` is set, #17 should use it instead of asking for a language.
- **#12 (voice intake):** cards appear in the queue once they are saved in `cards`. There is no route that saves a confirmed voice card yet.
- **#21 (card and verify page):** draw the six badge styles from `BadgePreview.tsx`, including `hostName`. Use `<QrCode value label />` and `qrPng(value)` from `src/components/app/QrCode.tsx`.
- **Deployment:** set `NEXT_PUBLIC_APP_URL` so shared links use the public address. Without it, the address of the current request is used.

## 6. Verification & Proof
- `npm run lint`: 0 errors
- `npm run typecheck`: 0 errors
- `npm test`: 27 files, 435 tests passed (55 new)
- `npm run build`: succeeded
- Browser check (Chromium, production build, real Postgres): register, sign in, preview, create, share, approve, revoke, second organiser, ended session and database outage. No sideways scroll at 768, 390 and 320px.
- Not tested: real AI designs (no Sarvam key locally, so AI answers were simulated), Safari and physical phones.
- Screenshots: `docs/Harshita/screenshots/issue-16/`
