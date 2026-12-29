# Organiser Studio Overhaul: Interactive Badge Preview Editor, Hanging Lanyard, Multi-Partner Logos, Share Settings Modal & Role Isolation

- **Author:** Vicky Patel (`@TheVicky1`)
- **Branch:** `fix/smoke-test-hardening` (PR [#100](https://github.com/TheVicky1/PRAMAAN/pull/100))
- **Primary Routes Touched:** `/app/organiser/events/new`, `/participate/[eventId]`, `/app/participant`, `/verify/[cardId]`, `/api/auth/*`, `/api/participant/*`, `/api/events`, `/api/verify/[cardId]`, `/api/mcp`
- **Verification Status:** `npm run lint` (0 errors), `npm run typecheck` (0 errors), `npm test` (58 test files, 1,019/1,019 tests passed), verified live on `http://localhost:3006` against local PostgreSQL 17.

---

## 1. Executive Summary & Problem Context

After deploying and testing the core PRAMAAN event-creation and participant badge flows locally (starting with a real test event, *Anvil Hackathon*), several high-impact usability, visual-polish, sharing, and role-isolation gaps surfaced during end-to-end walkthroughs:

1. **Rigid Badge Layout:** Organisers could pick a preset theme (`Marigold weave`, `Peacock arch`, `Midnight`, etc.) and fields (`College`, `Role`), but could not nudge individual elements, rename labels inline, hide unwanted items, or add quick custom text callouts without leaving PRAMAAN for Figma or Canva.
2. **Flat Preview Feel:** The ID card preview looked like a flat rectangle rather than a physical conference/hackathon badge hanging from a lanyard.
3. **Single-Logo Constraint:** Real college hackathons and community events feature multiple co-hosts, sponsors, and community partners, yet the organiser form only supported one static logo that could not be repositioned.
4. **No Organiser Control Over Participant Sharing:** Organisers had no way to toggle **LinkedIn** or **X** sharing on/off per event, nor provide a starter **Post message** template that participants could customize.
5. **Broken LinkedIn Composer Prefill:** Clicking **LinkedIn** from `SocialShareKit` used LinkedIn's older `/sharing/share-offsite/?url=...` endpoint, which opened an empty *"Share your thoughts..."* box and failed to render an OpenGraph preview on `localhost`.
6. **Cluttered Approved Badge Page:** On `/participate/[eventId]`, once a badge was approved, status copy, download buttons, `SaveBadge`, `HelpDesk`, and `SocialShareKit` were unevenly stacked in a lopsided 2-column layout.
7. **Perceived Organiser/Participant Dashboard Overlap:** Testing both roles in one browser left both `pramaan_session` and `pramaan_participant` cookies active simultaneously, and the top navbar (`SiteHeader`) displayed `Organisers` on participant pages and `My badges` on organiser pages.

This document records **what** was built, **how** every piece works internally, **why** each architectural decision was taken, **what impact it creates for organisers and participants**, and **how every edge case was validated**.

---

## 2. Complete Inventory of Files Created & Modified

| File | Type | Purpose & Key Changes |
| :--- | :--- | :--- |
| `src/types/pramaan.ts` | Modified | Added `BadgeElementLayout`, `BadgeLayout`, `EventShareConfig`, and extended `EventThemeConfig` with `layout`, `partnerLogos`, and `shareConfig`. |
| `src/lib/events/theme.ts` | Modified | Extended `ThemeSchema` with `BadgeElementLayoutSchema` (bounded `x`/`y`, `NO_CONTROL`, max 20 entries), `partnerLogos` (`LogoSchema`, max 6), and `ShareConfigSchema`. |
| `src/components/organiser/EditableSlot.tsx` | Created | Zero-dependency Figma/Canva-style interactive wrapper: hover dashed outline, `cursor-grab` / `cursor-grabbing`, pointer-capture drag, floating `Edit` / `×` toolbar, and inline `<input>` editing. |
| `src/components/organiser/BadgeLanyard.tsx` | Created | Reusable inline SVG hanging lanyard strap + metal swivel clasp dynamically colored with `primaryColor` and `accentColor`. |
| `src/components/organiser/BadgePreview.tsx` | Modified | Wrapped `title`, `name`, `logo`, each `field:<name>`, each `partner-logo:<index>`, `custom:*`, and `issuer` in `EditableSlot`; preserved crisp rounded inner corners when `overflow-visible` is active in editor mode. |
| `src/components/organiser/LogoPicker.tsx` | Modified | Added **Partner & sponsor logos (optional)** multi-file uploader (up to 6 logos, shrunk via `shrink()`), thumbnail strip with remove buttons, and matched button styling (`SECONDARY`) with **Upload image**. |
| `src/components/organiser/EventStudio.tsx` | Modified | Wired `layout`, `partnerLogos`, `selectedId`, **+ Add text**, **Reset layout**, `<BadgeLanyard />`, and the centered **Sharing options for participants** modal on **Create event**. |
| `src/components/card/IdCard.tsx` | Modified | Added `<BadgeLanyard />` above the official QR ID card so downloaded/displayed cards feel like real hanging badges. |
| `src/components/card/SharePicture.tsx` | Modified | Added `<BadgeLanyard />` hanging from the top edge of the privacy-safe share image (`Tell people you're going`). |
| `src/components/card/captions.ts` | Modified | Switched `shareLinks().linkedin` from `/sharing/share-offsite/?url=...` to `https://www.linkedin.com/feed/?shareActive=true&text=...` so caption + event link prefill directly inside LinkedIn's composer. |
| `src/components/card/SocialShareKit.tsx` | Modified | Wired `event.themeConfig.shareConfig` (conditionally showing LinkedIn/X buttons & prefilling organiser `postMessage`), auto-downloading the badge PNG on LinkedIn/X click, and tightened card typography/spacing. |
| `src/components/participate/SentStep.tsx` | Modified | Reorganized the approved participant badge page into 3 balanced visual bands (Hero + Badge → Share Card → Side-by-side Save & Help Desk). |
| `src/lib/participant/session.ts` | Modified | Updated `logIn()` to clear `pramaan_session` (`maxAge: 0`) right after setting `pramaan_participant`, preventing dual-role sessions in one browser. |
| `src/app/api/auth/login/route.ts` & `register/route.ts` | Modified | Cleared `pramaan_participant` on organiser login/register so roles stay mutually exclusive. |
| `src/components/app/SiteHeader.tsx` | Modified | Scoped top navigation by role: hides `Organisers` on `/participate/*` & `/app/participant/*`, and hides participant links on `/app/organiser/*`. |

---

## 3. Deep Technical Breakdown: How Each Feature Works

### 3.1 Mini Figma/Canva Badge Preview Editor (`EditableSlot.tsx`, `BadgePreview.tsx`, `EventStudio.tsx`)
- **Relative Delta Storage (`BadgeLayout`):** Instead of switching the entire badge to fragile absolute pixel positioning (which breaks across the 6 badge styles and responsive container widths), each element keeps its natural semantic layout and stores only its delta:
  ```ts
  export interface BadgeElementLayout {
    x?: number;      // clamped to [-180, 180] px
    y?: number;      // clamped to [-240, 240] px
    text?: string;   // custom text override (max 120 chars, NO_CONTROL)
    hidden?: boolean;// true when deleted/hidden by the organiser
  }
  ```
- **Deterministic Slot Keys:** Every movable part of the card maps to a stable key:
  - `title` — Event title & host subtitle
  - `logo` — Primary event logo (`draggable={false}` prevents native browser ghost-image dragging)
  - `name` — Holder dual-script name block
  - `field:<fieldName>` — Each detail field (`field:college`, `field:role`, etc.) moves, edits, and deletes independently
  - `partner-logo:<index>` — Each partner/sponsor logo moves and deletes independently
  - `custom:<n>` — Organiser-added custom text labels (`+ Add text`)
  - `issuer` — `"Issued by <organiser>"` footer line
- **Pointer-Capture Drag Mechanics:** `EditableSlot` uses `setPointerCapture` on `onPointerDown` with a 2px movement threshold so clicking or double-clicking never jitters the position, and `[data-editor-control]` guards ensure toolbar buttons and inline `<input>` clicks never initiate a drag.
- **Strict Read-Only Isolation:** When `editable` is omitted (in `DesignPicker` thumbnails, `IdCard`, `SharePicture`, and `PublicEventPage`), `EditableSlot` renders a plain SSR-safe `<div>` applying only `transform: translate(x, y)` and `hidden`—zero hover borders, zero grab cursors, zero floating toolbars.
- **Overflow & Corner Preservation:** In editor mode, the card frame switches to `overflow-visible` so the `-top-7` floating toolbar is never clipped at the top edge; `rounded-t-[13px]` and `rounded-b-[13px]` on inner color strips keep card corners crisp across `minimal`, `woven`, and `modern` styles.

### 3.2 Hanging Lanyard (`BadgeLanyard.tsx`)
- Built as a lightweight inline SVG (`viewBox="0 0 120 74"`, `aria-hidden="true"`) with zero external image assets so it works offline and renders cleanly inside HTML-to-Canvas PNG/PDF exports (`takePicture`).
- Dynamically inherits `primaryColor` for the two angled fabric straps, `accentColor` for the woven center stripes, and PRAMAAN's ink stroke (`#1b1642`) with a metallic crimp, swivel ring, and badge clip overlapping the top card edge (`-mb-2.5 z-10`).
- Mounted in three places: `EventStudio.tsx` (Badge Preview), `IdCard.tsx` (official QR badge), and `SharePicture.tsx` (shareable social image).

### 3.3 Multi-Partner & Sponsor Logos (`LogoPicker.tsx`)
- Preserves the distinction between:
  - **Logo (optional):** Primary event/host logo (`events.logo_url`, `48×48px` in the badge header).
  - **Partner & sponsor logos (optional):** Up to **6** extra logos (`themeConfig.partnerLogos`, `36×36px` in a row above the issuer line).
- Reuses `shrink()` (resizing PNG/JPEG/WebP on an offscreen `<canvas>` down to `MAX_LOGO_DATA_URL_LENGTH`, rejecting SVGs to prevent embedded scripts) and supports multi-file selection (`<input multiple>`), individual removal, and full drag-and-drop placement on the Badge Preview.
- Both **Upload image** and **+ Add partner logo** share identical `SECONDARY` button styling for visual consistency.

### 3.4 Create Event Share Settings Modal & LinkedIn/X Prefill (`EventStudio.tsx`, `SocialShareKit.tsx`, `captions.ts`)
- Clicking **Create event** validates the form (`reportValidity()`) and opens a centered modal (`role="dialog"`, `aria-modal="true"`) featuring:
  - **LinkedIn** `role="switch"` toggle (default `ON`)
  - **X (Twitter)** `role="switch"` toggle (default `ON`)
  - **Post message** `<textarea>` prefilled with *"Excited to be part of \<Event Name\>! Here is my official badge."* (editable by the organiser, max 500 chars)
  - **Back** and **Confirm & create event** buttons
- On the participant side (`SocialShareKit.tsx`):
  - Reads `event.themeConfig.shareConfig` (defaulting to both `true` for older events without `shareConfig`).
  - Prefills the participant's editable caption `<textarea>` with the organiser's `postMessage` + event hashtag/handles.
  - Hides the **LinkedIn** button if `linkedin === false` and hides the **X** button (and X character-count warning) if `x === false`.
- **LinkedIn Composer Fix (`captions.ts`):** Switched to `https://www.linkedin.com/feed/?shareActive=true&text=${encodeURIComponent(`${caption.trim()}\n\n${link}`)}` (matching Post Studio's `platforms.ts`) so the full post message and event link appear directly inside LinkedIn's composer. Clicking **LinkedIn** or **X** also triggers an automatic PNG download of the privacy-safe badge image (`saveFile`) so participants can attach it in one click.

### 3.5 Approved Participant Page Redesign (`SentStep.tsx` & `SocialShareKit.tsx`)
Reorganized `/participate/[eventId]` (when `status === "valid"`) from an uneven 2-column stack into **3 clear horizontal bands**:
1. **Band 1 — Hero Status & Official Badge:** Left column pairs the bilingual approval heading, **Make your post** / **My badges**, and **Download your official badge** (`Download PDF to print`, `Download picture`); right column frames the lanyard-mounted QR `IdCard` in `hand-drawn bg-mist`.
2. **Band 2 — Share Card (`Tell people you're going`):** Self-contained white `hand-drawn` card with balanced `0.9fr / 1.1fr` split between the lanyard-mounted `SharePicture` and the caption/share controls.
3. **Band 3 — Utility Row & Footer:** `SaveBadge` and `HelpDesk` sit evenly side-by-side (`md:grid-cols-2`), followed by a quiet footer strip for **Make another badge**.

### 3.6 Strict Organiser vs. Participant Isolation (`session.ts`, `auth/*`, `SiteHeader.tsx`)
- **Mutual Session Exclusion:**
  - `src/lib/participant/session.ts` (`logIn`): sets `pramaan_participant` first (preserving `Set-Cookie` header ordering expected by `tests/issue-73-participant.test.ts`), then expires `pramaan_session` (`maxAge: 0`).
  - `src/app/api/auth/login/route.ts` and `src/app/api/auth/register/route.ts`: set `pramaan_session` and call `clearParticipantSession(response)` (`pramaan_participant`, `maxAge: 0`).
- **Role-Scoped Top Navigation (`SiteHeader.tsx`):**
  - On participant routes (`/participate/*`, `/app/participant/*`), the **Organisers** button is hidden.
  - On organiser routes (`/app/organiser/*`), participant links (**Get a badge**, **Make a post**, **My badges**) are hidden.
  - On public/neutral pages (`/`, `/app`, `/post`, `/yatra`, `/agnipariksha`), both roles remain reachable.

---

## 4. User-Side Impact Summary

| Persona | Before | After |
| :--- | :--- | :--- |
| **Event Organiser** | Locked into rigid template positions; single static logo; no control over participant LinkedIn/X sharing or starter post text. | Can drag any text or logo on the badge, edit labels inline, add custom text & up to 6 partner logos, see a live hanging lanyard, and toggle LinkedIn/X + starter Post Message right before creating the event. |
| **Event Participant** | Cluttered approved badge screen; clicking LinkedIn opened an empty post box; saw an `Organisers` button in the header. | Clean 3-band page with hanging lanyard on both official & share cards; clicking LinkedIn/X prefills their customizable caption and auto-downloads their badge PNG; clean participant-only navigation. |
| **Gate Verifier / Public** | Unaffected read-only verification. | Issued cards inherit the organiser's exact custom layout & partner logos with zero editor chrome. |

---

## 5. End-to-End Sequence Flows

### 5.1 Drag, Edit, Persist & Render Flow (Organiser → PostgreSQL → Participant)
```text
Organiser (/app/organiser/events/new)
  │
  ├─► Hover over any Badge Preview slot (title, logo, name, field:college, partner-logo:0, issuer, custom:1)
  │     └─► EditableSlot renders dashed cobalt outline + cursor-grab + floating [Edit | ×] toolbar
  │
  ├─► Pointer drag (onPointerDown -> setPointerCapture -> onPointerMove -> onPointerUp)
  │     └─► Updates layout[slotId] = { x: clamp(-180..180), y: clamp(-240..240) }
  │
  ├─► Double-click or click [Edit]
  │     └─► Swaps slot to inline <input>; Enter/blur saves layout[slotId].text (syncs Event Name if slot === "title")
  │
  ├─► Click [×] Delete
  │     └─► custom:* removed from layout; built-in slot sets hidden: true (restorable via "Reset layout")
  │
  ├─► Click "Create event" -> Opens centered Share Settings Modal (LinkedIn ON/OFF, X ON/OFF, Post Message)
  │
  ▼
POST /api/events
  ├─► ThemeSchema (Zod) validates layout bounds, partnerLogos (<= 6, LogoSchema), shareConfig
  ├─► assertNotGovIdLookalike() enforces anti-impersonation guard
  └─► Persists theme_config JSONB in PostgreSQL `events` table
  │
  ▼
Participant (/participate/[eventId]) & Verifier (/verify/[cardId])
  ├─► BadgePreview renders WITHOUT `editable` prop -> zero grab cursors, zero toolbars
  ├─► Applies exact translate(x, y), custom text, hidden flags, partnerLogos, and <BadgeLanyard />
  └─► SocialShareKit reads shareConfig (shows only enabled platforms, prefills Post Message, auto-downloads PNG)
```

### 5.2 Organiser vs. Participant Mutual Session Exclusion Flow
```text
Browser with Organiser session (`pramaan_session`)
  │
  ├─► User signs in or registers as Participant (`POST /api/participant/login` or `/register`)
  │     ├─► Sets `pramaan_participant` (HttpOnly, SameSite=Lax, 7d TTL, purpose="participant-session")
  │     └─► Immediately expires `pramaan_session` (`Max-Age=0`)
  │
  └─► Participant visits `/participate/[eventId]` or `/app/participant`
        ├─► `SiteHeader` hides `Organisers` button (`participantSpace === true`)
        └─► Direct navigation to `/app/organiser` shows Organiser Sign-In form (`AuthPanel`), never organiser data

Browser with Participant session (`pramaan_participant`)
  │
  ├─► User signs in or registers as Organiser (`POST /api/auth/login` or `/register`)
  │     ├─► Sets `pramaan_session` (HttpOnly, SameSite=Lax, 7d TTL)
  │     └─► Immediately expires `pramaan_participant` (`Max-Age=0`)
  │
  └─► Organiser visits `/app/organiser`
        └─► `SiteHeader` hides `Get a badge`, `Make a post`, and `My badges` (`organising === true`)
```

---

## 6. Design Trade-offs & Why Each Decision Was Made

| Question | Decision Made | Why Not the Alternative? |
| :--- | :--- | :--- |
| **Why relative `translate(x, y)` instead of absolute canvas coordinates?** | Store `x`/`y` pixel deltas per semantic slot inside `themeConfig.layout`. | Absolute pixel coordinates break when switching between the 6 badge styles (`woven`, `arch`, `classic`, `minimal`, `bold`, `modern`) or when participant names wrap to 2 lines in Indic scripts. Relative deltas preserve responsive flow while allowing precise visual nudging. |
| **Why inline SVG for `BadgeLanyard` instead of a PNG/WebP image?** | Pure inline `<svg>` receiving `primaryColor` and `accentColor` props. | External images cannot dynamically match arbitrary hex colors generated by `Sarvam 105B` (`Design it for me`), and inline SVGs export cleanly with zero CORS tainting inside `takePicture()` PNG/PDF downloads. |
| **Why keep Main Logo separate from Partner & Sponsor Logos?** | Main logo (`events.logo_url`) stays `48×48px` in the header; up to 6 partner logos (`themeConfig.partnerLogos`) sit in a `36×36px` row above Issuer. | Preserves backwards compatibility with existing `events.logo_url` APIs, event cards, and tests while letting organisers add multiple sponsors/partners and drag every logo independently. |
| **Why auto-download PNG on LinkedIn/X click?** | Use `linkedin.com/feed/?shareActive=true&text=...` to prefill text AND trigger `saveFile()` for the share PNG. | Neither LinkedIn nor X web intent URLs allow third-party websites to attach a local image file without OAuth. Prefilling the exact caption + auto-downloading the privacy-safe PNG makes posting a 1-drag action on desktop and mobile. |
| **Why clear the opposite cookie on login instead of allowing dual sessions?** | `logIn()` in `participant/session.ts` clears `pramaan_session`, and organiser login/register clears `pramaan_participant`. | Prevents shared-device or local-testing confusion where a user testing as a participant could accidentally open the organiser dashboard without re-authenticating. |
| **Why put `pramaan_participant` first in `Set-Cookie`?** | Call `setCookie(response, ...)` before expiring `pramaan_session`. | Preserves single-header parsing in existing unit tests (`tests/issue-73-participant.test.ts`) that inspect the leading cookie in `Set-Cookie`, while browsers still process both directives. |

---

## 7. Security, Validation & Edge-Case Matrix

| Edge Case / Threat | How It Is Handled | Enforcing File |
| :--- | :--- | :--- |
| Malicious SVG uploaded as partner logo (XSS via `<script>`) | `LogoPicker` restricts MIME to `image/png`, `image/jpeg`, `image/webp`; `LogoSchema` rejects `data:image/svg+xml` on the server. | `src/components/organiser/LogoPicker.tsx`, `src/lib/events/logo.ts` |
| Oversized JSONB payload via hundreds of layout keys or huge offsets | `ThemeSchema` enforces `x ∈ [-180, 180]`, `y ∈ [-240, 240]`, `text ≤ 120 chars` (`NO_CONTROL`), `≤ 20` layout keys, and `≤ 6` partner logos. | `src/lib/events/theme.ts` |
| Browser native image ghost-drag hijacking logo drag | `draggable={false}` applied to primary and partner `<img>` tags inside `BadgePreview.tsx`. | `src/components/organiser/BadgePreview.tsx` |
| Floating toolbar clipped by card `overflow-hidden` | Editor mode uses `overflow-visible` on the outer frame with `rounded-t-[13px]` / `rounded-b-[13px]` on inner color bars. | `src/components/organiser/BadgePreview.tsx` |
| Accidental drag when clicking `Edit` or `×` | `onPointerDown` ignores targets inside `[data-editor-control]` and requires >2px movement before moving. | `src/components/organiser/EditableSlot.tsx` |
| Older events in PostgreSQL without `layout`, `partnerLogos`, or `shareConfig` | All three fields are optional in `EventThemeConfig` and `ThemeSchema`; `SocialShareKit` defaults `linkedin: true` and `x: true`. | `src/types/pramaan.ts`, `src/components/card/SocialShareKit.tsx` |
| Participant trying to access `/app/organiser` or `/api/events` | Organiser pages & APIs verify `pramaan_session` strictly; participant cookie is ignored (`401` / `AuthPanel`). | `src/lib/auth/session.ts`, `src/app/app/organiser/page.tsx` |

---

## 8. Verification & Regression Proof

### Automated Checks
```text
npm run lint       -> eslint .        (0 errors, 0 warnings)
npm run typecheck  -> tsc --noEmit    (0 errors)
npm test           -> vitest run      (58 passed test files, 1,019/1,019 passed tests)
```

### Key Suites Verified
- `tests/issue-16-organiser.test.ts` (35/35 passed) & `tests/issue-16-events-api.test.ts` (20/20 passed) — Event Studio & ThemeSchema validation
- `tests/issue-21-card.test.ts` (27/27 passed) — `IdCard`, `SharePicture`, `SocialShareKit`, `shareLinks()`
- `tests/issue-17-participate.test.ts` (18/18 passed) — Participant flow & `SentStep`
- `tests/issue-73-participant.test.ts` (25/25 passed) & `tests/issue-10-auth-events-cards.test.ts` (11/11 passed) — Mutual session isolation & auth cookies
- `tests/connected-flow.test.ts` (12/12 passed) & `tests/qa-participant.test.ts` (14/14 passed) — `SiteHeader` & cross-page flows
- `tests/smoke-hardening.test.ts` (3/3 passed) — `TEST_001` hardening regressions

### Live Environment Proof (`http://localhost:3006`)
- Local PostgreSQL 17 connected (`GET /api/health` → `200 {"service":"pramaan","status":"ok","database":"connected"}`).
- End-to-end verified on real test event **Anvil Hackathon**: Organiser signup/login → Badge Preview drag/edit/delete + hanging lanyard + partner logos → Create Event Share Modal (LinkedIn/X toggles + Post Message) → Participant voice intake & approval → 3-band approved badge page → LinkedIn composer prefilled with caption + auto-downloaded badge PNG.

---

## 9. Forensic Hardening & Loophole Remediation (`TEST_002` — All 9 Fixes)

Following the second live DB-connected smoke test (`TEST_002.md`), 9 subtle edge cases and loopholes (1 P1, 5 P2, 3 P3) were identified and fixed across the editor, share kit, post studio, and participant pages:

### 9.1 Real Participant Name Protection (P1 — `BadgePreview.tsx`)
- **Problem:** Double-clicking the sample name in the Event Studio saved `themeConfig.layout.name.text`, which was previously evaluated via `layout.name?.text ?? nameEn` even when rendering real participant badges (`holder` present).
- **Fix:** Scoped `layout.name.text` strictly to preview mode (`const displayEn = holder ? nameEn : (layout.name?.text ?? nameEn)`). Positional `x`/`y` layout offsets continue to apply to issued badges, while real participant names are guaranteed never to be overwritten.

### 9.2 Partner Logo Re-Indexing on Delete (P2 — `EventStudio.tsx`)
- **Problem:** Removing a partner logo shifted subsequent logos to lower array indices while `layout["partner-logo:<index>"]` remained tied to the old index, moving the wrong logo and leaving orphaned keys.
- **Fix:** Added `updatePartnerLogos(next)` in `EventStudio.tsx` to match surviving logo URLs to their previous indices, preserve each logo's exact `(x, y)` offset at its new index, and prune any removed `partner-logo:*` entries.

### 9.3 Mobile Touch Drag Stability (P2 — `EditableSlot.tsx`)
- **Problem:** Touch-dragging elements vertically on phones could trigger browser scroll and cancel pointer events without clearing `dragRef`.
- **Fix:** Added Tailwind `touch-none` (`touch-action: none`) when `!editing` and wired `onPointerCancel={onPointerUp}` so touch gestures never fight page scroll or leave stuck drag state.

### 9.4 Keyboard `Escape` Dismissal for Share Modal (P2 — `EventStudio.tsx`)
- **Problem:** The Create Event Share Settings Modal supported backdrop clicks and the **Back** button, but did not dismiss on `Escape`.
- **Fix:** Registered a `keydown` `useEffect` listener closing `shareModalOpen` on `Escape` whenever `!busy`.

### 9.5 Dynamic Helper Copy & Race-Free LinkedIn Sharing (P2 — `SocialShareKit.tsx`)
- **Problem:** Helper copy hardcoded mentions of LinkedIn and X even if both toggles were `OFF`, and `openLinkedin()` fired `copy()` and `download()` concurrently, creating a `setMessage()` race.
- **Fix:** Made helper copy dynamically reflect `showLinkedin` and `showX`, and refactored `openLinkedin()` into a sequential `async` handler that completes the PNG download and clipboard backup before setting a single deterministic status message.

### 9.6 Accessibility, Discoverability & Post Studio Parity (P3 — `ParticipantHome.tsx`, `/app`, `FinishStep.tsx`)
- **SSR `<h1>` on `/app/participant`:** Rendered `<PageTitle>My badges</PageTitle>` during the initial loading state of `ParticipantHome.tsx` (verified live: `PARTICIPANT_H1=True`).
- **Naam Yatra Discovery on `/app`:** Added `"Try Naam Yatra"` (`/yatra`) to the `"Just looking?"` quick-start strip in `src/app/app/page.tsx` (verified live: `APP_YATRA=True`).
- **Share Toggle Parity in Post Studio:** Filtered `PLATFORMS` in `src/components/post/FinishStep.tsx` against `facts.event.themeConfig?.shareConfig` (`linkedin !== false`, `x !== false`) with automatic fallback to the first enabled platform if the current selection is disabled.

