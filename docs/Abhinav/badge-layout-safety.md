# Badge layout: keep the name and the issuer on every badge

Follow-up to the badge editor from #110.

## 1. What Was Solved

The new editor lets an organiser move, rename and delete parts of the badge. Three things got through that break our own safety rules:

- The "Issued by" line could be deleted. Approved badges and their downloads then had a QR code and no issuer.
- The issuer line and the title could be replaced with any words, and those words skipped the government ID check. A badge could read "Aadhaar Card" and "Government of India".
- The holder's name could be dragged up to 180 px sideways on a 352 px card. On the issued badge the name was cut off at the edge, or gone.

## 2. Approach & How It Was Solved

- `src/lib/events/layout-safety.ts` (new): `safeLayout` removes `hidden` from the name and the issuer and removes any replacement words from the issuer. `layoutTexts` lists every word typed onto the badge.
- `src/lib/events/theme.ts`: the theme schema runs `safeLayout`, so a hidden issuer is never stored.
- `src/app/api/events/route.ts`: the words from the layout go to `assertNotGovIdLookalike` with the name, prompt, host and details.
- `src/components/organiser/BadgePreview.tsx`: runs `safeLayout` again when a badge is drawn, which covers events saved before this change. The issuer line is always "Issued by" and the issuer's name. Outside the editor (issued badges, downloads, and the sample on the public event page) the name and the issuer ignore the saved offset and stay where the design puts them.
- `src/components/organiser/EditableSlot.tsx`, `EventStudio.tsx`: no delete button on the name and the issuer, and the issuer can no longer be retyped.

No change to `src/types/pramaan.ts` and none to the database.

## 3. Fallbacks & Edge Cases

- Events already saved with a hidden or renamed issuer show the real issuer again, because the badge cleans the layout when it draws.
- Inside the editor the name and issuer can still be dragged, so the editor feels the same. The move is not applied anywhere else.
- The title, logo, details, partner logos and added text can still be moved and removed. They can still be dragged over each other or over the QR code; that is not fixed here.
- A custom title is still allowed, but it now goes through the government ID check.

## 4. Verification & Proof

- `tests/badge-layout-safety.test.ts`: 11 new tests for the three cases above, for themes saved earlier, for the editor still being able to drag, and for the missing delete buttons.
- `npm test`: 1117 passed. `npm run typecheck`, `npm run lint`, `npm run build`: pass.
- Run in Chrome on a local build with a local database:
  - A theme sent with a hidden issuer, issuer text "Government of India" and a hidden name is saved without those three.
  - A title or added text saying "Aadhaar Card" is refused with `GOV_ID_BLOCKED`. "Welcome to the fest" is accepted.
  - An event saved with the name moved 180 px right and the issuer moved 150 px left: the approved badge and its PNG show the full name, "Issued by" and the QR code. The sample on the public event page is in place too.
  - In the editor the issuer has no Edit and no delete, the name has no delete, and every part can still be dragged.
  - An event made before the editor existed looks the same.
- Not checked: phone width, the PDF, partner logo slots, and the other five badge designs in the browser.

![The issuer selected in the editor, with no delete button](screenshots/badge-safety-editor.jpg)
![An issued badge from an event whose name and issuer were dragged away](screenshots/badge-safety-issued.jpg)
![The public event page for the same event](screenshots/badge-safety-event-page.jpg)
