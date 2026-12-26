# Issue #16: Organiser Dashboard, Implementation Plan

**Goal:** An organiser can sign in, describe a badge in one line, see it, create the event, share its link and QR code, and approve or revoke cards.

**Architecture:** Server pages check the session cookie and choose what to show. Client components under `src/components/organiser/` do the work through the existing APIs. Two small API additions make the live preview and logo upload possible. Neither changes the database schema.

**Tech stack:** Next.js 15 App Router, React 19, Tailwind v4, zod, Vitest, plus one new package, `uqr` (MIT, no dependencies), for QR codes.

**Spec:** GitHub issue #16 and its comment, `docs/archive/DESIGN.md` section 2A, `docs/archive/PRD.md`, `docs/archive/RULESET_ISSUE.md`.

**Branch:** `feat/organiser-dashboard`, from up-to-date `main`. Harshita makes every commit and raises the PR.

## Global constraints

- Reuse `AppShell` and the #15 look: `font-display` headings, `font-brand` text, `font-native` for Indian scripts, `.hand-drawn` edges, `signal` / `geru` / `peacock` / `night` colours, quiet `paper` background behind forms and tables.
- Types come from `src/types/pramaan.ts`. Do not edit that file (PR #50 is changing it).
- Every organiser API call checks the session on the server. Hiding a button is never the protection.
- A blocked prompt shows the server's own message, for example `Government ID lookalike templates are not permitted (matched "Aadhaar").`
- The issuer's name appears on every badge preview.
- Works from 320px wide, with a keyboard, and with reduced motion.
- PR title: `feat(organiser): add event studio and review queue`. The body includes `Closes #16` and desktop and mobile screenshots.

## Decisions

| Question | Decision | Why |
| :--- | :--- | :--- |
| Live preview | Add `POST /api/events/preview` | Today the theme only exists after the event is saved, and events cannot be edited or deleted |
| Saving the previewed theme | `POST /api/events` accepts an optional, validated `themeConfig` | Otherwise the AI runs again and could save a different design from the one shown |
| Logo upload | The browser shrinks the image to 256px and sends it as a data URL, stored in the existing `events.logo_url` text column | The project has no file storage. A web address still works too |
| Counts on tabs | One `GET /api/cards?eventId=` call, filtered in the browser | One request, and the counts always match the rows |
| Expired cards | No tab. If one appears it is listed under Revoked with an "Expired" label | Nothing sets that status today |
| Dictated roster | Not in this issue | No API saves a roster as cards, so the screen would lead nowhere |

## Screens

```
/app/organiser  (signed out)            /app/organiser  (signed in)
+--------------------+-------------+    +----------------------------------+
| Sign in | Register | campus      |    | Your events        [New event]   |
| Email, password    | drawing     |    | [badge] Name   3 to check  Open  |
| [Sign in]          |             |    | [badge] Name   All clear   Open  |
+--------------------+-------------+    +----------------------------------+

/app/organiser/events/new               /app/organiser/events/[eventId]
+--------------------+-------------+    +----------------------------------+
| Event name         | live badge  |    | Name     Share link [Copy]  [QR] |
| Describe the badge | preview     |    +----------------------------------+
| [Preview badge]    | with logo,  |    | Flagged 2 | Pending 5 | Valid |  |
| Logo, hashtag,     | colours,    |    | Name (both scripts)  name match  |
| handles            | fields,     |    | why it was flagged               |
| [Create event]     | issuer      |    |              [Approve] [Revoke]  |
+--------------------+-------------+    +----------------------------------+
```

On phones each split becomes one column, and each table row becomes a stacked card.

## Files

| File | Responsibility |
| :--- | :--- |
| `src/lib/events/theme.ts` | Theme defaults, validation and generation, moved out of the events route |
| `src/lib/events/logo.ts` | What counts as an acceptable logo value |
| `src/app/api/events/preview/route.ts` | Theme preview without saving |
| `src/app/api/events/route.ts` (modify) | Accept `themeConfig` and uploaded logos |
| `src/components/organiser/organiser-api.ts` | Typed calls to the APIs, one error shape |
| `src/components/organiser/AuthPanel.tsx` | Sign in and register |
| `src/components/organiser/EventList.tsx` | The organiser's events with "to check" counts, sign out |
| `src/components/organiser/EventStudio.tsx`, `LogoPicker.tsx` | New event form |
| `src/components/organiser/BadgePreview.tsx`, `badge-colors.ts` | Badge drawn from a theme, readable text colours |
| `src/components/organiser/ShareLink.tsx` | Copy link, QR code, QR download |
| `src/components/app/QrCode.tsx` | QR code as SVG, reused by #21 |
| `src/components/organiser/ReviewQueue.tsx`, `review-model.ts` | Tabs, rows, approve and revoke |
| `src/app/app/organiser/page.tsx`, `events/new/page.tsx`, `events/[eventId]/page.tsx` | Session check and page layout |
| `tests/issue-16-events-api.test.ts`, `tests/issue-16-organiser.test.ts` | Tests |
| `docs/Harshita/issue-16.md` | Required log |

## Review focus

1. **Double click on Approve:** one request is sent, and the row's buttons are disabled until it returns.
2. **Session expires while the page is open:** a 401 shows "Your session ended. Sign in again." with a link, and typed form text is kept.
3. **Server returns an error page instead of JSON** (`GET /api/events` and `GET /api/cards` do this if the database is down): a plain message and a Retry button, never a blank page.
4. **Theme with poor contrast** (pale yellow with white text): text switches to dark ink.
5. **Very long names or fields:** they wrap and never push the buttons off a 320px screen.

---

### Task 1: Theme preview and logo support in the API

**Files:** create `src/lib/events/theme.ts`, `src/lib/events/logo.ts`, `src/app/api/events/preview/route.ts`; modify `src/app/api/events/route.ts`; test `tests/issue-16-events-api.test.ts`

**Produces:**
- `DEFAULT_THEME: EventThemeConfig`, `ThemeSchema` (zod: two `#rrggbb` colours, three badge styles, 1 to 6 field names of 1 to 40 characters)
- `generateTheme(prompt: string): Promise<{ themeConfig: EventThemeConfig; generated: boolean }>`, where `generated` is false when the default was used
- `LogoSchema`: an `http(s)` address up to 500 characters, or a base64 PNG, JPEG or WebP data URL up to 100,000 characters. SVG is refused
- `POST /api/events/preview`, body `{ name, prompt }`, returns `{ themeConfig, generated }`

- [ ] Write failing tests, with the session, database and `chatComplete` mocked as in `issue-10-auth-events-cards.test.ts`:
  - preview signed out: `401`, and the AI is not called
  - preview with "Aadhaar style card": `400`, `code: "GOV_ID_BLOCKED"`, and the AI is not called
  - preview returns the AI's theme with `generated: true`, and `dbQuery` is never called
  - AI failure returns `DEFAULT_THEME` with `generated: false`
  - 11th preview in a minute: `429` with `Retry-After`
  - create with a valid `themeConfig` saves exactly that theme and does not call the AI
  - create with a blocked word in a `themeConfig.fields` entry: `400 GOV_ID_BLOCKED`
  - create with `javascript:` or SVG logos: `400`; with a small PNG data URL: `201`
- [ ] Run `npx vitest run tests/issue-16-events-api.test.ts` and see them fail
- [ ] Implement. Limit previews with the existing `checkRateLimit("theme-preview:<organiserId>", 10, 60_000)`
- [ ] Run the new tests and `tests/issue-10-auth-events-cards.test.ts`. Both pass

### Task 2: Sign in, register and the events list

**Files:** create `organiser-api.ts`, `AuthPanel.tsx`, `EventList.tsx`, `src/app/app/organiser/page.tsx`; test `tests/issue-16-organiser.test.ts`

**Produces:**
- `class OrganiserApiError extends Error { status: number; code?: string }`
- `signIn`, `register`, `signOut`, `listEvents`, `previewTheme`, `createEvent`, `listCards(eventId?: string)`, `setCardStatus(cardId: string, action: "approve" | "revoke"): Promise<CardRecord>`

- [ ] Write failing tests:
  - a 500 with an HTML body becomes `OrganiserApiError` with "Something went wrong. Try again.", and raw database text from a 500 is never shown
  - a 401 on a signed-in call becomes "Your session ended. Sign in again."
  - a wrong password keeps the server's "Invalid email or password."
  - `AuthPanel` has labelled fields with `autocomplete` set to `email`, `current-password` and `new-password`, and states the 8 character minimum before submitting
- [ ] Implement. `page.tsx` calls `getAuthenticatedOrganiser()` and renders `AuthPanel` or `EventList`. After signing in, call `router.refresh()`
- [ ] Empty list: "No events yet" with a **New event** button
- [ ] Run the tests. They pass

### Task 3: Event studio with live badge preview

**Files:** create `EventStudio.tsx`, `LogoPicker.tsx`, `BadgePreview.tsx`, `badge-colors.ts`, `src/app/app/organiser/events/new/page.tsx`; extend `tests/issue-16-organiser.test.ts`

**Consumes:** `previewTheme`, `createEvent`
**Produces:** `readableText(background: string): "#1b1642" | "#ffffff"`; `<BadgePreview event={{ name, themeConfig, logoUrl }} issuerName />`

- [ ] Write failing tests:
  - `readableText("#fff3b0")` is `"#1b1642"` and `readableText("#1b1642")` is `"#ffffff"`
  - `BadgePreview` shows the event name, a sample name in both scripts, every theme field and "Issued by <name>"
  - each of the three badge styles renders different markup
- [ ] Implement. The preview updates on **Preview badge**, not on every key press, because each preview spends Sarvam credits
- [ ] If the prompt changes after a preview, mark it out of date. **Create event** then sends no `themeConfig`, so the server generates one from the new text
- [ ] When `generated` is false, say "We used our standard design because the AI could not be reached."
- [ ] Show a blocked prompt beside the field, using `role="alert"`, and keep everything typed
- [ ] On success go to `/app/organiser/events/<id>`
- [ ] Run the tests. They pass

### Task 4: Share link and QR code

**Files:** create `src/components/app/QrCode.tsx`, `ShareLink.tsx`, `src/app/app/organiser/events/[eventId]/page.tsx`; modify `package.json`; extend the tests

**Produces:** `<QrCode value: string label: string />`; `participantLink(eventId: string, origin: string): string`

- [ ] Write failing tests:
  - `participantLink(id, "https://x.com/")` is `https://x.com/participate/<id>`, with no double slash
  - `QrCode` renders an SVG with an accessible name
- [ ] Install `uqr` and implement. The origin is `NEXT_PUBLIC_APP_URL`, falling back to the current address
- [ ] If copying is blocked by the browser, select the link text so it can be copied by hand
- [ ] The page shows the site's 404 for a bad id, a missing event, or another organiser's event
- [ ] Run the tests. They pass

### Task 5: Review queue

**Files:** create `ReviewQueue.tsx`, `review-model.ts`; extend the tests

**Consumes:** `listCards`, `setCardStatus`
**Produces:** `groupCards(cards: CardRecord[]): Record<"flagged" | "pending" | "valid" | "revoked", CardRecord[]>`; `describeMatch(p: number | null): { label: string; tone: "good" | "check" | "bad" | "none" }`

- [ ] Write failing tests:
  - bands match `classifyPrismBand`: `0.8` is good, `0.79` and `0.4` are check, `0.39` is bad, `null` is "Not compared"
  - `groupCards` puts expired cards under revoked
  - actions per tab: flagged and pending offer Approve and Revoke, valid offers Revoke, revoked offers Approve again
- [ ] Implement tabs with arrow-key support and counts. Open on Flagged, or on Pending if nothing is flagged
- [ ] Each row: both names, language, role and college, name match, and every flag reason in full
- [ ] Approve and Revoke act in one click, announce the result, and roll the row back with a message if the call fails
- [ ] Refresh every 15 seconds while the tab is visible, without moving a row whose action is still running
- [ ] Run the tests. They pass

### Task 6: Full check and documentation

- [ ] Start a throwaway Postgres in Docker, run `npm run db:migrate`, and walk through it in a browser: register, preview, blocked prompt, create, copy link, scan the QR, approve, revoke, approve again, sign out. Cards are test rows inserted into that database only
- [ ] Repeat with a second organiser and confirm they cannot open or change the first one's event
- [ ] Check all five Review focus items, at 1440, 768, 390 and 320px, by keyboard, with no console errors
- [ ] `npm run lint`, `npm run typecheck`, `npm test`, `npm run build` (the build in a separate copy)
- [ ] Write `docs/Harshita/issue-16.md`, tick line 30 of `docs/archive/CHECKLIST.md`, and capture screenshots for the PR
