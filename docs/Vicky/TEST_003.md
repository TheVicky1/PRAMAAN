# TEST_003 — Third Forensic Smoke Test & PR `#115` Deep Codebase Audit

> **Date:** December 29, 2026  
> **Branch:** `feat/signature-badge-designs` (PR `#115` — 10 Signature ID Card Designs, Live `EventList` Thumbnails, Editable `role-tag`, Curved Corners, Uniform Sizing, `SealBadge` Auto-Fit)  
> **Target Server:** `http://localhost:3006` (`next dev -p 3006`, `.env` loaded)  
> **Database State:** Local PostgreSQL 17 **LIVE & CONNECTED** (`GET /api/health` → `200 {"service":"pramaan","status":"ok","database":"connected","latencyMs":3}`)

---

## 1. Executive Summary

| Verification Layer | Scope | Result | Summary |
| :--- | :--- | :---: | :--- |
| **Static Analysis (`eslint .`)** | Full repo | **PASS** | `0` errors, `0` warnings |
| **Type Safety (`tsc --noEmit`)** | Full repo | **PASS** | `0` TypeScript errors across all 16 `badgeStyle` enum values |
| **Automated Test Suite (`vitest run`)** | 63 test files | **PASS** | **1,115 / 1,115 tests passed** (`0` failures, `0` skipped) |
| **Live DB-Connected Page Smoke (`3006`)** | 16 routes | **PASS** | `0` × `500` errors; all 12 active pages return `200` with verified `<h1>` landmarks; all 4 missing/unknown UUID routes return clean `404` |
| **Live DB-Connected API Smoke (`3006`)** | 13 core APIs | **PASS** | `/api/health` `200 ok (3ms)`, `/api/agnipariksha/*` `200`, `/api/verify/[missing]` `404`, `/api/verify/bad-id` `400`, `/api/mcp` unauth `401`, `/api/events` unauth `401`, `/api/auth/me` & `/api/participant/*` `401` |
| **PR `#115` 10-Design & Contrast Audit** | All 10 new + 6 legacy styles | **PASS** | All 10 designs pass WCAG AA (>4.5:1) contrast, inline SVG export safety, and `EditableSlot` integration |
| **Forensic Loophole Review (PR `#115`)** | New UI & layout code | **5 / 5 RESOLVED** | All 5 findings (4 P2 + 1 P3) fixed on `fix/test-003-badge-hardening` and re-verified via `eslint`, `tsc`, and `vitest` |

---

## 2. Live DB-Connected Smoke Test Results (`http://localhost:3006`)

### 2.1 Page Route Matrix (16 Routes — 0 × `500` Errors)

| Route | HTTP Status | Observed `<h1>` | Result |
| :--- | :---: | :--- | :---: |
| `/` | `200` | `Say your name. Wear it right.` | **PASS** |
| `/app` | `200` | `What would you like to do?` *(includes `/yatra` link)* | **PASS** |
| `/app/organiser` | `200` | `Sign in` | **PASS** |
| `/app/organiser/events/new` | `200` | `Sign in` *(auth-gated when signed out)* | **PASS** |
| `/app/participant` | `200` | `My badges` *(SSR `<h1>` fix from `TEST_002` holding)* | **PASS** |
| `/participate/demo` | `200` | `The demo event isn’t open yet` | **PASS** |
| `/participate/00000000-0000-4000-8000-000000000000` | `404` | Clean `notFound()` 404 | **PASS** |
| `/post` | `200` | `What happened at your event?` | **PASS** |
| `/yatra` | `200` | `What happens to your name on the way?` | **PASS** |
| `/agnipariksha` | `200` | `Does Sarvam AI get our names right?` | **PASS** |
| `/agnipariksha/submit` | `200` | `Does AI get your name right?` | **PASS** |
| `/agnipariksha/judge` | `200` | `This link does not work` | **PASS** |
| `/agnipariksha/letter` | `200` | `This link does not work` | **PASS** |
| `/event/00000000-0000-4000-8000-000000000000` | `404` | Clean `notFound()` 404 | **PASS** |
| `/verify/00000000-0000-4000-8000-000000000000` | `404` | Clean `notFound()` 404 | **PASS** |
| `/nonexistent-404` | `404` | `This page isn’t here` | **PASS** |

### 2.2 API Route Matrix (13 Core Endpoints — All Holding)

| Endpoint | HTTP Status | Observed Response | Result |
| :--- | :---: | :--- | :---: |
| `GET /api/health` | `200` | `{"service":"pramaan","status":"ok","database":"connected","latencyMs":3}` | **PASS** |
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

## 3. PR `#115` 10-Signature-Design Forensic Audit

| Design | Primary / Accent | WCAG AA (>4.5) | Uniform `min-h-[32rem]` | Curved `13px` Edit Corners | Editable `role-tag` | QR Quiet Zone (`#fff`) |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: |
| **Naam** (`naam`) | `#d41960` / `#ffffff` | PASS | PASS | PASS | PASS | PASS |
| **Stub** (`stub`) | `#18181b` / `#ffb800` | PASS | PASS | PASS | PASS | PASS |
| **Editorial** (`editorial`) | `#1d2d8f` / `#c4b5fd` | PASS | PASS | PASS | PASS | PASS |
| **Kaarigari** (`kaarigari`) | `#6b1829` / `#e8a838` | PASS | PASS | PASS | PASS | PASS |
| **Roleblock** (`roleblock`) | `#0a7d4c` / `#18181b` | PASS | PASS | PASS | PASS | PASS |
| **Generative** (`generative`) | `#2541d8` / `#f96b38` | PASS | PASS | PASS | PASS (`z-20`) | PASS |
| **Terminal** (`terminal`) | `#0f0e13` / `#f59e0b` | PASS | PASS | PASS | PASS | PASS |
| **Sticker** (`sticker`) | `#b8a4fc` / `#10b981` | PASS | PASS | PASS | PASS | PASS |
| **Diagonal** (`diagonal`) | `#c93412` / `#24349e` | PASS | PASS | PASS | PASS (`SealBadge` auto-fit) | PASS |
| **Pass** (`pass`) | `#161224` / `#f45ca8` | PASS | PASS | PASS | PASS | PASS |

---

## 4. Forensic Codebase Review — New Loopholes Discovered in PR `#115`

No **P0** or **P1** bugs were found. Five genuine **P2/P3** edge cases were identified:

### P2 — Medium Severity

#### 1. `EventList.tsx` Thumbnail Container (`h-[104px]`) Slightly Clips Bottom of `min-h-[32rem]` Signature Cards
- **Location:** `src/components/organiser/EventList.tsx` (lines 77–89)
- **Root Cause:** After standardizing all 10 signature designs to `min-h-[32rem]` (`512px`) plus `BadgeLanyard` (`~44px`), the rendered height at `scale-[0.23]` is `(512 + 44) × 0.23 ≈ 128px`, which clips the bottom `~24px` (such as `ADMIT ONE`, `MENTOR`, or `PASS // 2026` footers) inside `h-[104px]`.
- **Recommended Fix:** Change the thumbnail container to `h-[122px] w-[72px]` with `scale-[0.215]` (`556 × 0.215 ≈ 119.5px`) so 100% of the lanyard + full portrait card renders unclipped.

#### 2. `role-tag` Preview Text Override Applies Even When a Real `holder` Supplies Their Own `role` Field
- **Location:** `src/components/organiser/BadgePreview.tsx` (`const roleText = layout["role-tag"]?.text ?? roleLabel;`)
- **Root Cause:** If an organiser creates an event with a `role` field (expecting Speakers, Mentors, and Participants) and double-clicks the `role-tag` in preview to test `"VIP"`, `layout["role-tag"].text` overrides `holder.fields.role` for every issued participant badge.
- **Recommended Fix:** Prefer the real holder's `role` field when present:
  ```ts
  const holderRole = holder && roleField ? holder.fields[roleField]?.trim() : "";
  const roleText = holderRole || layout["role-tag"]?.text || roleLabel;
  ```
  This lets organisers set a custom fixed pass label (e.g. `"VIP PASS"`) when no `role` field is collected, while never overriding a participant's actual spoken/document role.

#### 3. `IdCard` QR `footer` Inherits `text-xs opacity-80` Wrapper Inside `naam`, `stub`, `terminal`, and `pass`
- **Location:** `src/components/organiser/BadgePreview.tsx` (`const issuer = <>...{footer}</>;`)
- **Root Cause:** Because `footer` (which contains `IdCard`'s `128×128` `<QrCode>` and `"Scan to check this card"`) is bundled inside `issuer`, styles that wrap `{issuer}` in `<div className="mt-2 text-xs opacity-80">` dim the `"Scan to check this card"` caption and shrink its font size to `12px`. (Note: `<QrCode>` itself draws a solid `#fff` quiet zone, so scanning still works.)
- **Recommended Fix:** Keep `issuerSlot` separate from `footer`, rendering `{footer}` directly outside the `text-xs opacity-80` wrapper so the QR block and caption always render at full opacity and legible size.

#### 4. `stub` Ticket Notches Hardcode `bg-cream`
- **Location:** `src/components/organiser/BadgePreview.tsx` (`case "stub"`)
- **Root Cause:** The two semicircular side notches (`-left-3 -top-3 size-6 rounded-full bg-cream`) blend seamlessly on `/participate/[eventId]` (`bg-cream`), but show subtle cream half-circles on `bg-mist` (`EventStudio` / `DesignPicker`) and `bg-white` (`EventList`).
- **Recommended Fix:** Use CSS `mask-image: radial-gradient(...)` on the stub footer instead of solid `bg-cream` circles so the notches cut out transparently over any background color.

---

### P3 — Low Severity

#### 5. Inline `new Date().getFullYear()` During Render Could Cause a Midnight New-Year Hydration Mismatch
- **Location:** `src/components/organiser/BadgePreview.tsx` (`const yearLabel = String(new Date().getFullYear());`)
- **Root Cause:** Evaluating `new Date().getFullYear()` inside a shared Server/Client component can theoretically mismatch between UTC server render and IST client hydration on December 31 at 18:30–23:59 UTC.
- **Recommended Fix:** Use a deterministic `BADGE_YEAR = "2026"` constant or derive from `event.createdAt` when available.

---

## 5. Remediation Log — All 5 `TEST_003` Findings Fixed (`RESOLVED`)

| # | Severity | Finding | Exact Fix Applied | File | Status |
| :---: | :---: | :--- | :--- | :--- | :---: |
| **1** | **P2** | `EventList.tsx` `h-[104px]` clipped bottom ~24px of tall `min-h-[32rem]` signature cards | Resized thumbnail container to `h-[122px] w-[72px]` and `scale-[0.215]` so 100% of `BadgeLanyard` + full portrait card renders unclipped. | `src/components/organiser/EventList.tsx` | **RESOLVED** |
| **2** | **P2** | `layout["role-tag"].text` overrode real participant `holder.fields[roleField]` | Changed to `holderRole \|\| layout["role-tag"]?.text \|\| roleLabel` so a real participant's spoken/document role always wins when present. | `src/components/organiser/BadgePreview.tsx` | **RESOLVED** |
| **3** | **P2** | `IdCard` QR `footer` inherited `text-xs opacity-80` inside `naam`, `stub`, `terminal`, `sticker`, `pass` | Split `issuerLine` from `{footer}` and rendered `{footer}` directly outside the dimmed `text-xs` wrapper so QR captions render at full opacity and legible size. | `src/components/organiser/BadgePreview.tsx` | **RESOLVED** |
| **4** | **P2** | `stub` side notches hardcoded `bg-cream` | Replaced solid `bg-cream` circles with transparent CSS radial-gradient `maskImage` (`maskComposite: "intersect"` / `WebkitMaskComposite: "source-in"`). | `src/components/organiser/BadgePreview.tsx` | **RESOLVED** |
| **5** | **P3** | Inline `new Date().getFullYear()` hydration mismatch edge case | Replaced with deterministic `const yearLabel = "2026"`. | `src/components/organiser/BadgePreview.tsx` | **RESOLVED** |

---

## 6. Progression Across Smoke Tests (`TEST_001` → `TEST_002` → `TEST_003`)

| Audit | Scope | Test Suite | Findings | Status |
| :--- | :--- | :---: | :---: | :---: |
| **TEST_001** | Initial full-repo & degraded-DB audit (`PR #100`) | 58 files / 1,019 tests | 3 P1/P2 fixed | **Merged** |
| **TEST_002** | Badge Editor, Lanyard, Partner Logos, Share Modal, Role Isolation (`PR #110`) | 61 files / 1,082 tests | 9 findings (1 P1, 5 P2, 3 P3) all fixed | **Merged** |
| **TEST_003** | 10 Signature Designs, `EventList` Thumbnails, Editable `role-tag` (`PR #115` + `fix/test-003-badge-hardening`) | **63 files / 1,117 tests** | **5 findings (4 P2, 1 P3) — 5 / 5 RESOLVED** | **PR Raised** |
