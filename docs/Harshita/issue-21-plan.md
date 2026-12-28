# Issue #21: ID Card, Verify Page & Sharing Kit, Implementation Plan

**Goal:** An approved participant downloads a print-ready ID card with a QR code. Anyone who scans it sees whether it is valid and can hear the name. The participant can also share a picture that gives nothing private away.

**Architecture:** The badge drawing from #16 stays the only drawing. `IdCard` adds a QR code to it. The verify and event pages are server pages that read the database through small shared loaders. The card, its downloads and the sharing kit appear on the participant's own approved page (`SentStep` from #17), never on the public verify page.

**Spec:** GitHub issue #21 with both comments, `docs/archive/DESIGN.md` 2C, `PRD.md`, `SYSTEM_DESIGN.md` 5, `SECURITY_PRIVACY.md` 4 and 5, `issue-12.md` ("Hear this name").

**Branch:** `feat/id-card-verify-share`, from the latest `main` (which has #61). It does not need #63, and changes none of the files that PR changes. Harshita makes every commit and raises the PR.

## What is on `main` today

- **Ready:** `GET /api/verify/[cardId]`, `GET /api/verify/[cardId]/audio`, the six badge designs, the QR drawing, the participant page that notices approval.
- **Missing:** `/verify/[cardId]` and `/event/[eventId]` are 404s. There is no download, QR code on the badge, or sharing.
- **Captions are lost:** `voice-intake` returns them, but the phone drops them and nothing stores them. A badge made from a letter never gets one.
- **Nothing sets `expired`.** The page handles it, but it can only be tested by editing a row.

## Decisions

| Question | Decision | Why |
| :--- | :--- | :--- |
| Drawing | Reuse `BadgePreview`, with a place for the QR code | The card matches what the organiser chose, in all six designs |
| QR code | Holds only `https://<site>/verify/<card id>`; shown only when the card is valid | `SECURITY_PRIVACY.md` 4. An unapproved badge must not look official |
| Who can download | Only the participant's own page | Anyone can scan a card, so the verify page must not hand out a copy |
| PNG and PDF | Made in the browser. PNG from the drawing with `modern-screenshot` (MIT, no dependencies, one new package, exact version); PDF is one A6 page around that picture, written by a small function | Browsers shape Indian scripts correctly. The server image tool in Next.js does not do that reliably |
| Logo from another website | If that site refuses, download without the logo and say so | Fetching any address from our server would be a security hole. Uploaded logos always work |
| Verify page before approval | "Not issued yet", with no name, details or sound | Nobody has checked those details |
| Verify page when revoked or expired | Status, name and issuer; no details, no sound | The gate needs to know whose card it is, nothing more |
| Live status | Read on every open, never cached | A revoked card must show as revoked on the next scan |
| Share picture | Name in both scripts, event and host. No QR code, card id or other details | Details can be anything an organiser asks for, such as a blood group |
| Share links | Always `/event/[eventId]` | Vicky's comment on the issue |
| Event page | Event, host, a sample badge and "Get your badge" | Without it every shared link is a 404. The organiser still approves every badge |
| Captions | Keep Sarvam's captions on the phone with the card id. For letters, or a phone that forgot, use a ready sentence in English and ten languages. Always editable | No database change |
| Social sites | WhatsApp and X open with the caption filled in. LinkedIn takes only a link, so the caption is copied and the page says to paste it. Where the phone allows it, one Share button sends the picture and caption together | A web link can't attach a picture on any of the three |

## What people see

```
Verify page (after a scan)     Participant's approved page
+----------------------+       +-----------------------------+
| VALID   (green)      |       | Your badge is approved      |
| हर्षिता गुप्ता            |       | [ID card with QR code]      |
| Harshita Gupta       |       | [Download PNG] [PDF]        |
| ( > Hear this name ) |       |                             |
| College  Role        |       | Share it                    |
| Event                |       | [picture without QR code]   |
| Issued by, date      |       | English | हिन्दी   [caption]  |
+----------------------+       | [Share] WhatsApp X LinkedIn |
                               +-----------------------------+
```

## Files

| File | Responsibility |
| :--- | :--- |
| `src/lib/events/verify-card.ts` | `loadVerifyCard(cardId): Promise<PublicVerifyResponse \| null>`, taken out of the API route so the page and route share it |
| `src/app/api/verify/[cardId]/route.ts` (modify) | Uses the loader. The reply does not change |
| `src/lib/events/links.ts` (modify) | `cardLink`, `eventLink`, and `siteOrigin` moved here from the organiser page |
| `src/lib/events/public-event.ts` (modify) | Adds `hashtag` and `socialHandles` |
| `src/app/verify/[cardId]/page.tsx`, `not-found.tsx`, `error.tsx` | The verify page |
| `src/components/card/VerifyResult.tsx`, `HearName.tsx` | Status and details; the sound button with its messages |
| `src/app/event/[eventId]/page.tsx`, `not-found.tsx`, `error.tsx` | The event page, with title and picture for link previews |
| `src/components/organiser/BadgePreview.tsx` (modify) | Optional `footer` below the details, used for the QR code; can hide the details |
| `src/components/card/IdCard.tsx`, `CardDownloads.tsx` | The card; its two buttons |
| `src/components/card/export.ts` | `cardPng(node)`, `pngToPdf(png)`, file names |
| `src/components/card/SocialShareKit.tsx`, `captions.ts` | The kit; ready captions and share links |
| `src/components/participate/SentStep.tsx`, `flow.ts`, `ParticipantFlow.tsx` (modify) | Show the card and kit when approved; remember captions |
| `tests/issue-21-verify.test.ts`, `tests/issue-21-card.test.ts`, `tests/issue-21-share.test.ts` | Tests |
| `docs/Harshita/issue-21.md` | Required log |

## Tasks

In order of importance, so a late cut costs the least.

### 1. Verify page
- Status in words and colour: Valid green, Revoked red, Expired amber, Not issued yet grey.
- "Hear this name" plays `audioUrl`. Separate messages for too busy (429), no longer valid (409) and any other failure, each with a way to try again.
- Tests: each of the five statuses shows only what the table above allows; bad and unknown ids get the not-found page; the API reply is unchanged.

### 2. ID card and QR code
- QR code at least 25 mm wide on A6, black on white with its quiet border, in all six designs.
- Tests: the code decodes to exactly the verify link; no QR code unless the status is `valid`; long names and five details stay inside the card.

### 3. Downloads
- **First step is a trial:** export one Tamil and one Hindi card in Chrome and in Safari's engine. If the fonts or picture fail in Safari, draw the card on a canvas instead. The rest of the plan stays the same.
- PNG at least 1240 px wide (A6 at 300 dpi). File names use the event and person's name, never the card id.
- Tests: the PDF opens as one A6 page; file names are safe; a refused logo gives a card without it and a message.

### 4. Event page
- Loads with `loadPublicEvent`. The sample badge uses a made-up person. Shows no real participants, organiser email or prompt.
- Preview tags: title, description and one PRAMAAN picture as PNG.

### 5. Sharing kit
- Picture, caption box, English and own-language switch, Share button where supported, WhatsApp, X, LinkedIn, copy caption, download picture.
- Tests: no link, caption or file name ever contains the card id or `/verify/`; the picture has no QR code or details; X posts stay within its 280 limit; hashtags and Indian scripts survive in the links.

### 6. Prove it
- All tests, typecheck, lint, production build. Browser run on a throwaway Postgres with simulated Sarvam: make a badge, approve it, download both files, read the QR code from the downloaded PNG, open it, hear the name, revoke it, scan again.
- Sizes 320, 390, 768 and 1440 px, keyboard, reduced motion. Review, log, screenshots, `CHECKLIST.md`.

## Review focus

1. A card revoked after it was printed or downloaded shows Revoked on the next scan.
2. A very long name, or a long college name, never pushes the QR code off the card.
3. A download pressed before the Indian-script font has loaded still has the right letters.
4. The participant's page is opened on another phone, or its memory was cleared: nothing breaks, and captions fall back.
5. `NEXT_PUBLIC_APP_URL` is missing or wrong on the live site: every printed QR code would point to the wrong place. The log says to check it before printing.

## Not included

- Organisers printing many cards at once.
- Cloned voices. `/api/voice-clone` still has no login.
- Setting an expiry date.

## Not testable on this computer

Real Sarvam sound needs `SARVAM_API_KEY`. Scanning with a real phone, iPhone sound and downloads, and link previews on the three social sites need the live site. The ten ready captions need a speaker of each language.
