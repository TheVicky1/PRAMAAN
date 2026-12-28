# Issue #21: ID Card, Verify Page & Sharing Kit

- **Issue:** [#21](https://github.com/TheVicky1/PRAMAAN/issues/21)
- **Assignee:** Harshita Gupta (`@CodedStars-hub`)
- **Branch:** `feat/id-card-verify-share`
- **Status:** Implemented, awaiting review

---

## 1. What Was Solved
An approved participant can download their ID card with a QR code and share a picture that gives nothing private away. Scanning the code shows whether the card is valid and plays the name. Shared links open a public event page.

## 2. Files Created & Modified

| File | Purpose |
| :--- | :--- |
| `src/app/verify/`, `src/components/card/VerifyResult.tsx`, `HearName.tsx` | Verify page, status and sound button |
| `src/app/event/`, `public/art/share.jpg` | Event page and its link preview |
| `src/components/card/IdCard.tsx`, `CardDownloads.tsx`, `export.ts` | Card with QR code, PNG and PDF |
| `src/components/card/SocialShareKit.tsx`, `SharePicture.tsx`, `captions.ts` | Picture, captions and share links |
| `src/lib/events/verify-card.ts` | One query, used by the verify page and the API. The API reply is unchanged |
| `src/lib/events/links.ts`, `site-origin.ts`, `public-event.ts` | Card and event links, the site's address, hashtag and handles |
| `src/components/organiser/BadgePreview.tsx` | Can take a footer or hide details; long native names shrink on narrow screens |
| `src/components/participate/` | Approved page shows the card and kit; captions are kept on the phone |
| `tests/issue-21-verify.test.ts`, `tests/issue-21-card.test.ts` | Tests |
| `package.json` | Adds `modern-screenshot` 4.7.0 (MIT, no dependencies) |

## 3. Approach
- **One drawing.** The card is the design the organiser chose in #16, with a QR code added.
- **The QR code holds only the verify link**, and is drawn only for a valid card.
- **Status is read on every open**, so a revoked card shows as revoked on the next scan.
- **Downloads are made in the browser**, which shapes Indian scripts correctly. The PDF is one A6 page.
- **The sharing kit never receives the card id.** Its links go to `/event/[eventId]`.

| Status | Name | Details | Sound |
| :--- | :--- | :--- | :--- |
| Valid | Yes | Yes | Yes |
| Revoked, Expired | Yes | No | No |
| Pending, Flagged ("Not issued yet") | No | No | No |

This table is about the page. `GET /api/verify/[cardId]` still returns the name and details for every status, as before, because the participant's page needs them.

## 4. Fallbacks & Edge Cases
1. **Logo from another website** that refuses copying: the card is saved without it, and the page says so.
2. **Slow connection:** the picture waits for the right font.
3. **No Sarvam caption** (a letter, a change to the badge, or a cleared phone): a ready sentence in English and the person's language.
4. **LinkedIn takes only a link**, so the caption is copied for pasting. No site accepts a picture through a link; phones that can share files get one button for picture and caption.
5. **Sound fails:** separate messages for too many listeners, a card that is no longer valid, and everything else.
6. **Very long names and five long details** make a tall card. On A6 its QR code shrinks to about 18 mm. Usual cards keep it above 25 mm.

## 5. Before Printing
- `NEXT_PUBLIC_APP_URL` must be the live address. Every QR code is made with it, and a printed code can't be changed.

## 6. Verification
- `npm test`: 34 files, 560 tests passed. Typecheck and lint: 0 errors. Production build: succeeded.
- Production build, throwaway Postgres and simulated Sarvam, in Chromium and in WebKit (Safari's engine): all six designs in six languages downloaded as PNG and PDF, and every PNG's QR code read back as the right link. Name played, card revoked, scanned again as Revoked.
- Fonts delayed by 2.5 seconds: same picture. No sideways scroll at 320, 390, 768 and 1440 px.
- **Known, not from this issue:** React error 418 appears on a few page loads, also on `/participate/demo`, which this branch does not change. React redraws the page by itself.
- **Not tested:** real Sarvam sound, real phones, a printed card, and link previews on WhatsApp, X and LinkedIn. These need the live site.
- **To do:** a speaker of each language should check the ready captions in `captions.ts`.
- Screenshots: `docs/Harshita/screenshots/issue-21/`
