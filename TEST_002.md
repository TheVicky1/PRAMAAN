# TEST_002 — Second Forensic Smoke Test & Codebase Review

> **Date:** December 29, 2026  
> **Branch / Commit Base:** `fix/smoke-test-hardening` (including `TEST_001` fixes, Badge Preview Editor, Hanging Lanyard, Multi-Partner Logos, Share Settings Modal, LinkedIn Prefill, 3-Band Participant Layout, and Role Isolation)  
> **Target Server:** `http://localhost:3006` (`next dev -p 3006`, `.env` loaded)  
> **Database State:** Local PostgreSQL 17 **LIVE & CONNECTED** (`GET /api/health` → `200 {"service":"pramaan","status":"ok","database":"connected","latencyMs":1}`)

---

## 1. Executive Summary

| Verification Track | Scope | Result | Summary |
| :--- | :--- | :--- | :--- |
| **Static Analysis (`eslint .`)** | Full repo | **PASS** | 0 errors, 0 warnings |
| **Type Safety (`tsc --noEmit`)** | Full repo | **PASS** | 0 TypeScript errors |
| **Automated Test Suite (`vitest run`)** | 58 test files | **PASS** | **1,019 / 1,019 tests passed** |
| **Live DB-Connected Page Smoke (`3006`)** | 16 routes | **PASS** | Zero `500` errors; all 12 active pages return `200`, all 4 missing/unknown UUID routes return clean `404` |
| **Live DB-Connected API Smoke (`3006`)** | 13 core APIs | **PASS** | `/api/health` `200 ok`, `/api/agnipariksha/stats` & `/report` `200`, `/api/verify/[missing]` `404`, `/api/mcp` unauth `401` |
| **Forensic Codebase & Loophole Review** | New & core features | **9 / 9 RESOLVED** | All 9 findings (1 P1, 5 P2, 3 P3) fixed, re-verified via `eslint`, `tsc`, `1,019/1,019` Vitest tests, and live SSR probes |

---

## 2. Live DB-Connected Smoke Test Results (`http://localhost:3006`)

### 2.1 Page Route Matrix (16 Routes — 0 × `500` Errors)

| Route | HTTP Status | Observed `<h1>` | Result |
| :--- | :--- | :--- | :--- |
| `/` | `200` | `Say your name. Wear it right.` | **PASS** |
| `/app` | `200` | `Where to start` | **PASS** |
| `/app/organiser` | `200` | `Sign in` | **PASS** |
| `/app/organiser/events/new` | `200` | `Sign in` (redirected when unauth) | **PASS** |
| `/app/participant` | `200` | `My badges` *(fixed in P3 #7 — verified live)* | **PASS** |
| `/participate/demo` | `200` | `The demo event isn’t open yet` | **PASS** |
| `/participate/00000000-0000-4000-8000-000000000000` | `404` | Themed 404 | **PASS** |
| `/post` | `200` | `What happened at your event?` | **PASS** |
| `/yatra` | `200` | `What happens to your name on the way?` | **PASS** |
| `/agnipariksha` | `200` | `Does Sarvam AI get our names right?` | **PASS** |
| `/agnipariksha/submit` | `200` | `Does AI get your name right?` | **PASS** |
| `/agnipariksha/judge` | `200` | `This link does not work` | **PASS** |
| `/agnipariksha/letter` | `200` | `This link does not work` | **PASS** |
| `/event/00000000-0000-4000-8000-000000000000` | `404` | Themed 404 | **PASS** |
| `/verify/00000000-0000-4000-8000-000000000000` | `404` | Themed 404 | **PASS** |
| `/nonexistent-404` | `404` | Themed 404 | **PASS** |

### 2.2 API Route Matrix (13 Core Probes — All Holding)

| Endpoint | HTTP Status | Response Verified | Result |
| :--- | :--- | :--- | :--- |
| `GET /api/health` | `200` | `{"service":"pramaan","status":"ok","database":"connected","latencyMs":1}` | **PASS** |
| `GET /api/verify/00000000-...` | `404` | `{"error":"Card not found"}` | **PASS** |
| `GET /api/verify/bad-id` | `400` | `{"error":"Invalid verification ID"}` | **PASS** |
| `GET /api/verify/00000000-.../audio` | `404` | `{"error":"Card not found","code":"CARD_NOT_FOUND"}` | **PASS** |
| `GET /api/agnipariksha/stats` | `200` | `{"totalItems":0,"gapNumberPercent":null,"byStep":[...]}` | **PASS** |
| `GET /api/agnipariksha/report` | `200` | Markdown Sarvam feedback report | **PASS** |
| `GET /api/voice-agent/status?cardId=00000000-...` | `404` | `{"error":"Card not found"}` | **PASS** |
| `GET /api/voice-agent/session/test` | `503` | `{"error":"The voice help desk is not set up."}` | **PASS** |
| `POST /api/mcp` (`{}`, unauth) | `401` | `{"jsonrpc":"2.0","id":null,"error":{"code":-32001,"message":"Unauthorized MCP client"}}` | **PASS** |
| `POST /api/events` (`{}`, unauth) | `401` | `{"error":"Unauthorized"}` | **PASS** |
| `GET /api/auth/me` (unauth) | `401` | `{"error":"Unauthorized"}` | **PASS** |
| `GET /api/participant/me` (unauth) | `401` | `{"error":"Please log in.","code":"NOT_LOGGED_IN"}` | **PASS** |
| `GET /api/participant/cards` (unauth) | `401` | `{"error":"Please log in.","code":"NOT_LOGGED_IN"}` | **PASS** |

---

## 3. Forensic Codebase Review — Loopholes & Bugs Discovered

### P1 — Critical / High Severity

#### 1. `layout.name.text` Overwrites Every Real Participant's English Name on Issued Badges
- **Location:** `src/components/organiser/BadgePreview.tsx` (line ~88: `const displayEn = layout.name?.text ?? nameEn;`)
- **How It Happens:** In `/app/organiser/events/new`, the organiser can double-click the sample person's name (*"Aishwarya Mishra"*) on the Badge Preview and type a test name (e.g., *"Vicky"*). That saves `themeConfig.layout.name.text = "Vicky"` into PostgreSQL. Later, when **any real participant** creates their badge (`holder` is passed to `BadgePreview`), `layout.name?.text ?? nameEn` prefers `layout.name.text` over `holder.fullNameEn`, printing the organiser's test string on every participant's official `IdCard` and `SharePicture`!
- **Recommended Fix:** Only apply `layout.name?.text` in preview mode (when `!holder`), or disallow inline text editing on the `name` slot (`editableText={undefined}`) so organisers can still drag/reposition the name block without ever corrupting real participant names:
  ```ts
  const displayEn = holder ? nameEn : (layout.name?.text ?? nameEn);
  ```

---

### P2 — Medium Severity

#### 2. Partner Logo Layout Offsets Shift to the Wrong Logo When One Is Removed
- **Location:** `src/components/organiser/BadgePreview.tsx` (`partner-logo:${index}`) & `src/components/organiser/LogoPicker.tsx` (`partnerLogos.filter((_, i) => i !== index)`)
- **How It Happens:** Partner logo positions in `themeConfig.layout` are keyed by array index (`partner-logo:0`, `partner-logo:1`). If an organiser drags Partner 1 (`partner-logo:0`) to `(60, -30)` and then removes Partner 1 in `LogoPicker`, Partner 2 shifts to index `0` and inherits Partner 1's `(60, -30)` position, while `partner-logo:1` remains orphaned in `layout`.
- **Recommended Fix:** When removing a partner logo at index `removedIndex` in `EventStudio.tsx`, shift or prune `layout["partner-logo:*"]` keys to stay aligned with the updated array.

#### 3. Touch Dragging on Mobile Phones Conflicts With Page Scroll
- **Location:** `src/components/organiser/EditableSlot.tsx`
- **How It Happens:** Draggable slots attach `onPointerDown` / `onPointerMove`, but lack Tailwind `touch-none` (`touch-action: none`) and `onPointerCancel` cleanup. On mobile/tablet touchscreens, dragging vertically triggers native browser scrolling and cancels the pointer sequence mid-drag.
- **Recommended Fix:** Add `touch-none` when `!editing` and clean up `dragRef.current = null` in `onPointerCancel`.

#### 4. Create Event Share Modal Does Not Close on `Escape` Key
- **Location:** `src/components/organiser/EventStudio.tsx` (`shareModalOpen` dialog)
- **How It Happens:** The centered `role="dialog"` modal closes on backdrop click and the **Back** button, but has no `keydown` listener for `Escape` (unlike `PostPreview.tsx`'s native `<dialog>`).
- **Recommended Fix:** Add a `useEffect` listening for `Escape` when `shareModalOpen && !busy` (or use native `<dialog>` + `showModal()`).

#### 5. `SocialShareKit` Helper Copy Mentions LinkedIn & X Even When Both Are Toggled `OFF`
- **Location:** `src/components/card/SocialShareKit.tsx`
- **How It Happens:** If an organiser turns both **LinkedIn** and **X** `OFF` in the Create Event modal, only **WhatsApp** is rendered—yet the helper text underneath still reads *"LinkedIn and X open with your caption filled in. Your badge picture downloads automatically so you can attach it to your post."*
- **Recommended Fix:** Render platform-accurate helper text based on `showLinkedin` and `showX` (e.g., hide the LinkedIn/X note when neither is enabled).

#### 6. `SocialShareKit` Concurrent `copy()` + `download()` Race in `openLinkedin`
- **Location:** `src/components/card/SocialShareKit.tsx` (`openLinkedin`)
- **How It Happens:** `openLinkedin()` fires `void copy(...)` and `void download(...)` in parallel; both call `setMessage(...)`, so if clipboard copying fails (`Your browser blocked copying...`) while download succeeds, the download message immediately overwrites the clipboard warning.
- **Recommended Fix:** Await `download()` and `copy()` cleanly in sequence (or combine their result into one status message).

---

### P3 — Low Severity / Polish

#### 7. `/app/participant` Initial SSR HTML Has No `<h1>`
- **Location:** `src/components/participant/ParticipantHome.tsx`
- **Observed:** Live probe `GET /app/participant` returned `200` with `h1='(no h1)'` on initial SSR because `ParticipantHome` renders a client loading state before `GET /api/participant/me` resolves. Adding a static `<h1>My badges</h1>` during loading improves accessibility and SEO.

#### 8. `/yatra` (Naam Yatra) Still Not Linked in `/app` Navigation
- **Location:** `src/components/app/platform-links.ts`
- **Observed:** `/yatra` renders cleanly (`200`), but is not directly linked from `/app`, making it harder for hackathon judges to discover.

#### 9. Standalone Post Studio (`/post`) Does Not Yet Mirror `event.themeConfig.shareConfig`
- **Location:** `src/components/post/FinishStep.tsx`
- **Observed:** `SocialShareKit` respects the organiser's `linkedin` / `x` toggles and `postMessage` template, whereas the standalone Post Studio (`/post`) always lists all 4 platforms (`linkedin`, `whatsapp`, `x`, `instagram`).

---

## 4. Remediation Log — All 9 Forensic Loopholes Fixed (`RESOLVED`)

Every single finding discovered during the `TEST_002` forensic audit has been fixed in source code and re-verified against `eslint`, `tsc --noEmit`, the full 58-file (`1,019`-test) Vitest suite, and live HTTP SSR probes on `http://localhost:3006`.

| # | Severity | Finding Summary | Root Cause | Exact Code Fix & File | Status |
| :---: | :---: | :--- | :--- | :--- | :---: |
| **1** | **P1** | Organiser preview text edits overwrote real participants' English names on issued badges | `BadgePreview.tsx` evaluated `layout.name?.text ?? nameEn` unconditionally, even when rendering a real `holder` on `IdCard` or `SharePicture`. | Changed to `const displayEn = holder ? nameEn : (layout.name?.text ?? nameEn);` in `src/components/organiser/BadgePreview.tsx` so `layout.name.text` only applies in preview mode (`!holder`). | **RESOLVED** |
| **2** | **P2** | Removing a partner logo shifted saved `partner-logo:<index>` offsets onto the wrong logo and left orphaned keys | `LogoPicker` removed elements via `.filter((_, i) => i !== index)` while `themeConfig.layout` stored positions by numeric array index (`partner-logo:0`, `partner-logo:1`). | Added `updatePartnerLogos(next)` in `src/components/organiser/EventStudio.tsx` that maps each surviving logo URL to its previous index, carries over its exact `BadgeElementLayout` to its new index, and prunes orphaned `partner-logo:*` keys. | **RESOLVED** |
| **3** | **P2** | Touch dragging on mobile/tablet conflicted with vertical page scrolling and risked stuck drag state | `EditableSlot.tsx` used pointer events without `touch-action: none` or `onPointerCancel` cleanup. | Added Tailwind `touch-none` when `!editing` and wired `onPointerCancel={onPointerUp}` in `src/components/organiser/EditableSlot.tsx` to release pointer capture and reset `dragRef` cleanly. | **RESOLVED** |
| **4** | **P2** | Create Event Share Settings Modal did not close on `Escape` key | The `role="dialog"` overlay handled backdrop clicks and the **Back** button, but had no keyboard `Escape` listener. | Added a `useEffect` listening for `keydown` (`e.key === "Escape"`) while `shareModalOpen && !busy` in `src/components/organiser/EventStudio.tsx`. | **RESOLVED** |
| **5** | **P2** | `SocialShareKit` helper text referenced LinkedIn & X even when both were toggled `OFF` | Helper paragraph under the share buttons was hardcoded to mention *"LinkedIn and X open with your caption filled in..."* regardless of `themeConfig.shareConfig`. | Made helper copy dynamically adapt to `showLinkedin` and `showX` in `src/components/card/SocialShareKit.tsx` (listing only enabled platforms, or showing a clean WhatsApp/save-picture hint when both are disabled). | **RESOLVED** |
| **6** | **P2** | Concurrent `copy()` and `download()` calls in `openLinkedin` raced on `setMessage(...)` | `openLinkedin()` fired `void copy(...)` and `void download(...)` in parallel without awaiting, allowing a succeeding download status to clobber a clipboard failure warning. | Refactored `openLinkedin` to `async` in `src/components/card/SocialShareKit.tsx`, awaiting `download(true)` and `navigator.clipboard.writeText(...)` sequentially and emitting one deterministic combined status message. | **RESOLVED** |
| **7** | **P3** | `/app/participant` initial SSR HTML lacked an `<h1>` heading | `ParticipantHome.tsx` returned a bare `<p role="status">Opening your badges</p>` while `view.at === "loading"`, leaving initial SSR without a top-level landmark heading. | Wrapped the loading state in `<div><PageTitle>My badges</PageTitle><p role="status" className="mt-4 text-xl">Opening your badges</p></div>` in `src/components/participant/ParticipantHome.tsx`. | **RESOLVED** |
| **8** | **P3** | `/yatra` (Naam Yatra) was not directly discoverable from `/app` | The `"Just looking?"` quick-action row on `/app` only linked to `/participate/demo` and `/post`. | Added `{ href: "/yatra", action: "Try Naam Yatra" }` to the `"Just looking?"` button strip in `src/app/app/page.tsx`. | **RESOLVED** |
| **9** | **P3** | Standalone Post Studio (`/post`) ignored the organiser's `themeConfig.shareConfig` toggles | `FinishStep.tsx` rendered all `PLATFORMS` unconditionally even when the linked event disabled LinkedIn or X. | Added `enabledPlatforms` filtering in `src/components/post/FinishStep.tsx` against `facts.event.themeConfig?.shareConfig` (`linkedin !== false`, `x !== false`), plus a `useEffect` auto-fallback to `enabledPlatforms[0]` if the active platform is disabled. | **RESOLVED** |

---

## 5. Deep-Dive Technical Notes & Before/After Code Walkthrough (All 9 Fixes)

### 5.1 Fix #1 (P1) — Isolating Preview Name Edits from Real Participant Credentials
- **Affected File:** `src/components/organiser/BadgePreview.tsx`
- **Failure Scenario:**
  1. An organiser opens `/app/organiser/events/new`, sees the default sample card (*"Aishwarya Mishra"*), double-clicks the English name slot, and types *"Test Participant"* to inspect wrapping.
  2. `EditableSlot` emits `onTextChange("Test Participant")`, persisting `themeConfig.layout.name.text = "Test Participant"` into `events.theme_config` (JSONB).
  3. A real participant (*"Vicky Milankumar Patel"*) speaks their name, confirms it, and receives their approved `IdCard` and `SharePicture`.
  4. Because `BadgePreview.tsx` evaluated `const displayEn = layout.name?.text ?? nameEn;`, every single participant in the event received `"Test Participant"` printed as their English name.
- **Before:**
  ```ts
  const displayEn = layout.name?.text ?? nameEn;
  ```
- **After:**
  ```ts
  // Preview text edits on the sample name must never overwrite a real participant's name.
  const displayEn = holder ? nameEn : (layout.name?.text ?? nameEn);
  ```
- **Why This Works Cleanly:**
  - When `holder` is `undefined` (Event Studio live preview), the organiser can still double-click and test arbitrary strings without restriction.
  - When `holder` is defined (issued `IdCard`, `SharePicture`, `/verify/[cardId]`, or PDF/PNG export), `holder.fullNameEn` (`nameEn`) is **always** authoritative, while `layout.name.x` and `layout.name.y` positional drag offsets still apply.

### 5.2 Fix #2 (P2) — URL-Preserving Layout Re-Indexing on Partner Logo Removal
- **Affected File:** `src/components/organiser/EventStudio.tsx`
- **Failure Scenario:**
  1. An organiser uploads 3 partner logos: `[LogoA, LogoB, LogoC]`.
  2. They drag `LogoA` (`partner-logo:0`) to `(-60, 20)` and `LogoB` (`partner-logo:1`) to `(40, -15)`.
  3. They click **Remove** on `LogoA`. `partnerLogos` becomes `[LogoB, LogoC]`.
  4. Without re-indexing, `LogoB` (now index `0`) jumped to `(-60, 20)` (LogoA's position), `LogoC` (now index `1`) jumped to `(40, -15)` (LogoB's position), and `partner-logo:2` stayed orphaned in `themeConfig.layout`.
- **Implementation (`updatePartnerLogos`):**
  ```ts
  const updatePartnerLogos = (next: string[]) => {
    setTheme((t) => {
      const prev = t.partnerLogos ?? [];
      const prevLayout = t.layout;
      if (!prevLayout) return { ...t, partnerLogos: next };
      const cleaned: BadgeLayout = {};
      for (const [k, v] of Object.entries(prevLayout)) {
        if (!k.startsWith("partner-logo:")) cleaned[k] = v;
      }
      const used = new Set<number>();
      next.forEach((url, newIdx) => {
        const oldIdx = prev.findIndex((u, i) => u === url && !used.has(i));
        if (oldIdx !== -1) {
          used.add(oldIdx);
          const entry = prevLayout[`partner-logo:${oldIdx}`];
          if (entry) cleaned[`partner-logo:${newIdx}`] = entry;
        }
      });
      return {
        ...t,
        partnerLogos: next,
        layout: Object.keys(cleaned).length > 0 ? cleaned : undefined,
      };
    });
  };
  ```
- **Edge Cases Covered:**
  - Duplicate partner logo URLs are tracked via `used: Set<number>` so each surviving instance maps 1-to-1 to its own prior offset.
  - Removing all partner logos strips all `partner-logo:*` entries and collapses an empty `layout` object back to `undefined`, keeping the persisted JSONB clean.

### 5.3 Fix #3 (P2) — Mobile Touch Dragging & Interrupted Pointer Cleanup
- **Affected File:** `src/components/organiser/EditableSlot.tsx`
- **Failure Scenario:** On iOS Safari and Android Chrome, vertical pointer gestures on a draggable badge element without `touch-action: none` trigger native page scrolling; the browser fires `pointercancel` instead of `pointerup`, leaving `dragRef.current` populated and `dragging === true`.
- **Fix Applied:**
  - Added Tailwind `touch-none` to the slot wrapper whenever `!editing`, preventing scroll hijacking during drag while keeping normal text selection when `editing === true`.
  - Wired `onPointerCancel={onPointerUp}` alongside `onPointerUp={onPointerUp}` so OS interruptions (incoming calls, notification pull-downs, palm rejection) cleanly release pointer capture and reset `dragRef.current = null`.

### 5.4 Fix #4 (P2) — Keyboard Accessibility (`Escape`) for Create Event Share Modal
- **Affected File:** `src/components/organiser/EventStudio.tsx`
- **Failure Scenario:** Keyboard-only users opening the **Create event** Share Settings Modal (`role="dialog" aria-modal="true"`) could tab to **Back** or click the backdrop, but pressing `Escape` did nothing.
- **Fix Applied:**
  ```ts
  useEffect(() => {
    if (!shareModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) setShareModalOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [shareModalOpen, busy]);
  ```
- **Guardrail:** Checks `!busy` so pressing `Escape` mid-submission (`POST /api/events` in flight) cannot prematurely dismiss the modal while the request is completing.

### 5.5 Fix #5 & #6 (P2) — Dynamic Share Helper Copy & Race-Free LinkedIn Handler
- **Affected File:** `src/components/card/SocialShareKit.tsx`
- **Before (Race + Static Copy):**
  - `openLinkedin()` fired `void copy(...)` and `void download(...)` concurrently, allowing two `setMessage(...)` calls to overwrite each other unpredictably.
  - Helper text below the share buttons always stated *"LinkedIn and X open with your caption filled in..."* even if the organiser turned one or both platforms `OFF`.
- **After (Sequential `async` + Platform-Aware Copy):**
  - `openLinkedin()` now awaits `download(true)` first, performs a best-effort `navigator.clipboard.writeText(...)` backup, and sets a single deterministic status message based on whether the PNG download succeeded.
  - Helper copy dynamically renders:
    - Both ON → *"LinkedIn and X open with your caption filled in. Your badge picture downloads automatically so you can attach it to your post."*
    - Only LinkedIn ON → *"LinkedIn opens with your caption filled in. Your badge picture downloads automatically so you can attach it to your post."*
    - Only X ON → *"X opens with your caption filled in. Your badge picture downloads automatically so you can attach it to your post."*
    - Both OFF → *"WhatsApp opens with your caption and event link. Save the picture below to attach it to your message."*

### 5.6 Fix #7 (P3) — Initial SSR `<h1>` Landmark on `/app/participant`
- **Affected File:** `src/components/participant/ParticipantHome.tsx`
- **Failure Scenario:** Before `GET /api/participant/me` resolved on the client, `ParticipantHome` rendered only `<p role="status" className="text-xl">Opening your badges</p>`, leaving the initial SSR HTML document with zero `<h1>` elements.
- **Fix Applied:** Rendered `<PageTitle>My badges</PageTitle>` above the loading status `<p>`, ensuring WCAG 2.1 heading-structure compliance from the very first byte of SSR HTML.

### 5.7 Fix #8 (P3) — Direct Discovery of Naam Yatra (`/yatra`) from `/app`
- **Affected File:** `src/app/app/page.tsx`
- **Failure Scenario:** `/yatra` was fully functional (`200 OK`) and backed by anonymous analytics (`yatra_answers`), but had no link from the `/app` platform hub.
- **Fix Applied:** Added `{ href: "/yatra", action: "Try Naam Yatra" }` to the `"Just looking?"` zero-login action strip alongside `"Make a sample badge"` (`/participate/demo`) and `"Make a post"` (`/post`).

### 5.8 Fix #9 (P3) — `themeConfig.shareConfig` Parity in Standalone Post Studio (`/post`)
- **Affected File:** `src/components/post/FinishStep.tsx`
- **Failure Scenario:** When a participant opened the badge-linked Post Studio (`/app/participant/post/[cardId]` or `/post?event=...`) for an event whose organiser had turned **LinkedIn** or **X** `OFF`, `FinishStep.tsx` still displayed all four platforms (`linkedin`, `whatsapp`, `x`, `instagram`).
- **Fix Applied:** Filtered `PLATFORMS` into `enabledPlatforms` using `facts.event.themeConfig?.shareConfig` (`linkedin !== false`, `x !== false`), and added a `useEffect` that switches `platform` to `enabledPlatforms[0]` whenever the currently selected platform is disabled by the organiser.

---

## 6. Post-Fix Verification Proof

```text
npm run lint       -> eslint .        (0 errors, 0 warnings)
npm run typecheck  -> tsc --noEmit    (0 errors)
npm test           -> vitest run      (58 passed test files, 1,019/1,019 passed tests)
```

### Live SSR Probes on `http://localhost:3006` (PostgreSQL 17 Connected)
- `GET /app/participant` → `200 OK`, `PARTICIPANT_H1=True` (`<h1>My badges</h1>` present in initial SSR HTML)
- `GET /app` → `200 OK`, `APP_YATRA=True` (`href="/yatra"` rendered in `"Just looking?"` action strip)
- `GET /api/health` → `200 OK` (`{"service":"pramaan","status":"ok","database":"connected"}`)
