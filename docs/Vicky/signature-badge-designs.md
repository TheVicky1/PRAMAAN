# Signature ID Card Designs, Live Event Thumbnails & Badge Preview Polish

> **Author:** Vicky Patel (`@TheVicky1`)  
> **Date:** December 29, 2026  
> **Branch:** `feat/signature-badge-designs`  
> **Scope:** 10 conference/poster-grade ID card designs, live miniature ID card thumbnails in the Organiser Dashboard (`EventList.tsx`), uniform portrait sizing, curved inner corner polish in edit mode, editable `role-tag` slots across all 10 styles, and auto-fitting `SealBadge` typography.

---

## 1. Executive Summary & Problem Context

After shipping the interactive Badge Preview Editor, hanging lanyard (`BadgeLanyard.tsx`), multi-partner logos, and `TEST_002` forensic hardening (`PR #110`), four high-impact visual and UX gaps remained in the Organiser Studio and Dashboard:

1. **Blank Color Swatches in Organiser Dashboard (`EventList.tsx`):** Every event row on `/app/organiser` showed a tiny `40×56px` blank two-color rectangle next to the event name, making it impossible to recognize which badge design or layout belonged to which event at a glance.
2. **Legacy Design Presets Needed Conference-Grade Polish (`badge-designs.ts`, `BadgePreview.tsx`):** The original 8 presets (`Marigold weave`, `Peacock arch`, etc.) shared a small set of basic frames. Upgrading to **10 distinct, poster-grade conference pass designs** (`Naam`, `Stub`, `Editorial`, `Kaarigari`, `Roleblock`, `Generative`, `Terminal`, `Sticker`, `Diagonal`, `Pass`) elevates PRAMAAN's print-ready visual identity while keeping all 6 legacy styles backwards-compatible.
3. **Edit-Mode Corner Bleed & Uneven Preview Heights:** Because edit mode uses `overflow-visible` (to avoid clipping the floating `Edit / ×` hover toolbar), inner colored header/footer/spine blocks initially showed square corners peeking over the `rounded-2xl` outer border, and cards with less vertical artwork rendered shorter than `Kaarigari` in the Design picker grid.
4. **Non-Editable Role Tags & Circular Seal Overflow:** The signature `MENTOR` / `PARTICIPANT` pass tags were static elements that organisers could not drag, rename, or hide, and 11-character words like `"PARTICIPANT"` overflowed horizontally out of the circular `SealBadge` on the **Diagonal** design.

This document records the complete architecture, implementation details, WCAG contrast verification, edge-case fixes, and regression test proof for all four upgrades.

---

## 2. Complete Inventory of Files Modified & Created

| File | Action | Purpose |
| :--- | :---: | :--- |
| `src/types/pramaan.ts` | Modified | Extended `EventThemeConfig["badgeStyle"]` union with all 10 new styles (`naam`, `stub`, `editorial`, `kaarigari`, `roleblock`, `generative`, `terminal`, `sticker`, `diagonal`, `pass`) while retaining all 6 legacy styles. |
| `src/lib/events/theme.ts` | Modified | Updated `BADGE_STYLES` Zod enum in `ThemeSchema` so the server validates and persists all 16 badge styles cleanly. |
| `src/components/organiser/badge-designs.ts` | Modified | Replaced `BADGE_DESIGNS` presets with the 10 new signature designs, each paired with WCAG AA (>4.5 contrast) palettes and distinct Indian language preview scripts. |
| `src/components/organiser/BadgePreview.tsx` | Modified | Implemented all 10 signature badge layouts with pure inline SVG artwork (`HalftoneBurst`, `KolamMotif`, `BauhausMosaic`, `WaveStrip`, `SealBadge`, `PunchSlot`), uniform `min-h-[32rem]` portrait framing, `rounded-*-13px` inner corners, `<EditableSlot id="role-tag">`, and auto-fitting `SealBadge` typography. |
| `src/components/organiser/DesignPicker.tsx` | Modified | Tuned thumbnail container height (`h-44`) and uniform scale (`scale-[.285]`) so all 10 portrait badges align identically in the picker grid. |
| `src/components/organiser/EventList.tsx` | Modified | Replaced the blank two-color swatch with a live scaled (`74×104px`, `scale-[0.23]`) miniature `<BadgeLanyard />` + `<BadgePreview />` thumbnail for each event. |
| `docs/Vicky/signature-badge-designs.md` | Created | Full engineering log, design specification, contrast audit, and verification proof. |

---

## 3. All 10 Signature ID Card Designs

Every new design is implemented using pure Tailwind CSS and inline `<svg>` primitives (zero external raster dependencies), guaranteeing crisp rendering at any DPI and zero CORS tainting during `takePicture()` PNG/PDF badge exports.

| # | Style ID | Display Name | Primary Color | Accent Color | Sample Script | Signature Visual Motifs & Structure |
| :-: | :--- | :--- | :--- | :--- | :---: | :--- |
| **1** | `naam` | **Naam** | `#d41960` | `#ffffff` | Hindi (`hi-IN`) | Full-bleed vivid magenta poster pass, top pill `PunchSlot`, uppercase year tag, oversized native name, dashed hairline divider, full-width white `role-tag` bar anchored at bottom. |
| **2** | `stub` | **Stub** | `#18181b` | `#ffb800` | Hindi (`hi-IN`) | Jet-black concert pass featuring a radial golden `HalftoneBurst` SVG in the top-right corner, outlined pill `role-tag`, semicircular side ticket notches, and a perforated amber `ADMIT ONE` tear-off footer. |
| **3** | `editorial` | **Editorial** | `#1d2d8f` | `#c4b5fd` | Tamil (`ta-IN`) | Warm cream (`#f5f1e6`) magazine layout with a rotated vertical royal-indigo spine (`writing-mode: vertical-rl`) carrying `EVENT / YEAR`, tilted lavender `role-tag`, and crisp hairline divider. |
| **4** | `kaarigari` | **Kaarigari** | `#6b1829` | `#e8a838` | Marathi (`mr-IN`) | Heritage craft card pairing a deep maroon upper panel and intricate golden diamond-lattice `KolamMotif` SVG with a warm parchment (`#f7f1e3`) lower credential panel. |
| **5** | `roleblock` | **Roleblock** | `#0a7d4c` | `#18181b` | Bengali (`bn-IN`) | Emerald green festival frame with top `PunchSlot`, crisp white inset body for high-legibility name/details, and a full-width bold italic black `role-tag` banner at the base. |
| **6** | `generative` | **Generative** | `#2541d8` | `#f96b38` | Gujarati (`gu-IN`) | Bauhaus geometric `BauhausMosaic` SVG (cobalt/tangerine quarter-circles and arcs) across the upper band, floating `z-20` `role-tag` badge, and clean off-white (`#faf8f4`) credential body. |
| **7** | `terminal` | **Terminal** | `#0f0e13` | `#f59e0b` | Telugu (`te-IN`) | Obsidian developer CLI pass with subtle 18px monospace grid background, `+ badge/2026` metadata header, `~/pramaan $ whoami` prompt line, and full-width amber status bar. |
| **8** | `sticker` | **Sticker** | `#b8a4fc` | `#10b981` | Kannada (`kn-IN`) | Playful periwinkle zine pass with rotated circular year badge, slightly tilted white name card with hard `#1b1642` offset shadows, and mint offset `role-tag` sticker. |
| **9** | `diagonal` | **Diagonal** | `#c93412` | `#24349e` | Punjabi (`pa-IN`) | Swiss diagonal slash card with `clip-path: polygon(...)` vermilion header, overlapping circular cobalt dashed `SealBadge` `role-tag`, and warm cream (`#faf7f0`) body. |
| **10** | `pass` | **Pass** | `#161224` | `#f45ca8` | Malayalam (`ml-IN`) | Backstage VIP concert pass with top `PunchSlot`, oversized tilted neon-pink `role-tag` headline, zig-zag `WaveStrip` SVG divider, and crisp `PASS // 2026` footer tag. |

---

## 4. Deep Technical Details & Polish Fixes

### 4.1 Live Miniature ID Card Thumbnails (`src/components/organiser/EventList.tsx`)
Instead of maintaining a separate thumbnail renderer that could drift from the actual badge, `EventList.tsx` renders the real `<BadgeLanyard />` + `<BadgePreview />` components inside a clipped, non-interactive thumbnail container:
```tsx
<span
  aria-hidden="true"
  className="pointer-events-none relative row-span-2 h-[104px] w-[74px] shrink-0 select-none overflow-hidden sm:row-span-1"
>
  <span className="block w-[320px] origin-top-left scale-[0.23]">
    <BadgeLanyard
      primaryColor={event.themeConfig.primaryColor}
      accentColor={event.themeConfig.accentColor}
    />
    <BadgePreview
      event={{ name: event.name, logoUrl: event.logoUrl, themeConfig: event.themeConfig }}
      issuerName={organiserName}
    />
  </span>
</span>
```
- **Why this works cleanly:**
  - `aria-hidden="true"`, `pointer-events-none`, and `select-none` ensure screen readers and mouse/touch clicks pass cleanly to the parent `<Link href="/app/organiser/events/[eventId]">` with zero nested interactive elements.
  - Every customisation the organiser saved (lanyard colors, partner logos, custom dragged positions, chosen signature style) appears immediately in their dashboard event list.

### 4.2 Uniform Portrait Sizing Across All 10 Designs (`BadgePreview.tsx` & `DesignPicker.tsx`)
- **Problem:** Designs with compact headers (`editorial`, `roleblock`, `diagonal`) rendered significantly shorter than `kaarigari`, creating jagged rows in the Design picker grid.
- **Fix:**
  - Added `isSignature` detection on the outer `frame()` wrapper applying `flex min-h-[32rem] flex-col` to all 10 new designs (preserving exact vertical proportions matching **Kaarigari**).
  - Converted each design's main body container to `flex flex-1 flex-col` and pushed bottom banners/footers down with `mt-auto`, so every card's bottom bar aligns flush at the exact same baseline.
  - Standardized `DesignPicker.tsx` thumbnail slots to `h-44` with `scale-[.285]` and `top-3` centering so all 10 thumbnails have identical pixel width and height.

### 4.3 Curved Inner Corners in Edit Mode (`BadgePreview.tsx`)
- **Problem:** When `editable` is active in `/app/organiser/events/new`, the outer card frame uses `overflow-visible` so the floating `Edit / ×` toolbar never gets clipped. Without explicit inner corner radii, top headers (`kaarigari`, `generative`, `diagonal`), left spines (`editorial`), and bottom banners (`roleblock`, `terminal`, `stub`, `pass`) rendered sharp 90° corners overlapping the `rounded-2xl` (`16px`) outer `3px` border.
- **Fix:** Applied exact inner radii (`16px - 3px = 13px`) via `rounded-t-[13px]`, `rounded-b-[13px]`, `rounded-l-[13px]`, and `rounded-r-[13px]` on every edge-touching inner panel across all 10 styles.

### 4.4 Draggable, Editable & Deletable `role-tag` Slot (`BadgePreview.tsx`)
- **Problem:** Organisers could edit event title, name, fields, issuer, and logos, but could not edit or move the signature `MENTOR` / `PARTICIPANT` tag rendered on the 10 new designs.
- **Fix:**
  - Computed `const roleText = layout["role-tag"]?.text ?? roleLabel;` and created a shared `roleTag(children, className)` helper wrapping every design's role badge in `<EditableSlot id="role-tag" label="Role tag" item={layout["role-tag"]} editable={editable} editableText={roleText}>`.
  - On **Generative**, separated the `overflow-hidden rounded-t-[13px]` mosaic container from the `absolute bottom-2.5 right-3 z-20` `roleTag` wrapper so hovering over `MENTOR` displays the full `Edit / ×` toolbar without clipping.
  - Persists seamlessly inside `themeConfig.layout["role-tag"]` with zero schema changes required (`ThemeSchema` already allows up to 20 arbitrary `BadgeElementLayout` keys).

### 4.5 Auto-Fitting Circular `SealBadge` Typography (`BadgePreview.tsx`)
- **Problem:** Editing the **Diagonal** design's `role-tag` to a longer word like `"PARTICIPANT"` (11 uppercase characters) caused the text to spill outside the circular cobalt seal.
- **Fix:** Updated `SealBadge` to `size-16 overflow-hidden px-1.5` with dynamic length-aware sizing:
  - `> 10` characters (`PARTICIPANT`, `COORDINATOR`): `text-[6.5px] tracking-tight`
  - `8–10` characters (`VOLUNTEER`, `ORGANISER`): `text-[7.5px] tracking-normal`
  - `≤ 7` characters (`MENTOR`, `SPEAKER`, `VIP`): `text-[9px] tracking-wide`
  - Paired with `max-w-full break-words` so any custom label stays strictly inside the dashed circular stamp.

---

## 5. Backwards Compatibility & WCAG Contrast Guarantee

| Check | Status | Details |
| :--- | :---: | :--- |
| **Legacy 6 Styles Preserved** | **PASS** | `minimal`, `modern`, `classic`, `woven`, `arch`, and `bold` remain valid in `EventThemeConfig`, `ThemeSchema`, and `BadgePreview.tsx` so all existing PostgreSQL events and legacy tests render identically. |
| **WCAG AA Contrast (>4.5:1)** | **PASS** | All 10 new `BADGE_DESIGNS` `primaryColor` values pass `contrast(primaryColor, readableText(primaryColor)) > 4.5` (enforced automatically by `tests/issue-16-organiser.test.ts`). |
| **Unique Design Keys** | **PASS** | All 10 presets have unique `badgeStyle + primaryColor` tuples. |
| **Zero CORS Tainting on PNG/PDF Export** | **PASS** | All 6 new decorative motifs (`PunchSlot`, `HalftoneBurst`, `KolamMotif`, `BauhausMosaic`, `WaveStrip`, `SealBadge`) are pure inline SVG / CSS with zero external image URLs. |

---

## 6. Verification & Regression Proof

```text
npm run lint       -> eslint .        (0 errors, 0 warnings)
npm run typecheck  -> tsc --noEmit    (0 errors)
npm test           -> vitest run      (63 passed test files, 1,115 / 1,115 passed tests)
```

### Key Suites Verified
- `tests/issue-16-organiser.test.ts` (35/35 passed) — `BADGE_DESIGNS` uniqueness, WCAG AA >4.5 contrast across all 10 designs, and legacy style rendering.
- `tests/badge-editor-hardening.test.ts` (7/7 passed) — `ThemeSchema`, `BadgePreview` real-holder name protection, `BadgeLanyard` inline SVG tinting.
- `tests/qa-organiser.test.ts` (20/20 passed) — Organiser Event Studio and `EventList` flows.
- `tests/issue-21-card.test.ts` (27/27 passed) — `IdCard` rendering and exports.

### Live Local Verification (`http://localhost:3006`)
- Verified `/app/organiser` displays scaled miniature ID cards with hanging lanyards next to each event.
- Verified `/app/organiser/events/new` renders all 10 signature designs uniformly sized like **Kaarigari**, with smooth curved inner corners in edit mode, draggable/editable/deletable `role-tag` pills, and clean `"PARTICIPANT"` fit inside the **Diagonal** `SealBadge`.

---

## 7. Before vs. After User Experience Summary

| Surface | Before This Update | After This Update |
| :--- | :--- | :--- |
| **Organiser Dashboard (`/app/organiser`)** | Small `40×56px` solid color box with no preview of card style, logo, or layout. | Live `74×104px` scaled miniature of the real ID card + theme-matched `BadgeLanyard` for every event. |
| **Design Picker (`/app/organiser/events/new`)** | 8 basic legacy card presets with uneven heights across styles. | 10 poster-grade conference designs (`Naam`, `Stub`, `Editorial`, `Kaarigari`, `Roleblock`, `Generative`, `Terminal`, `Sticker`, `Diagonal`, `Pass`), all locked to uniform portrait proportions (`min-h-[32rem]`, `scale-[.285]`). |
| **Edit Mode Visual Polish** | Inner colored headers/footers/spines showed sharp 90° corners against the `rounded-2xl` card border under `overflow-visible`. | Exact `13px` inner radii (`rounded-t-[13px]`, `rounded-b-[13px]`, `rounded-l-[13px]`, `rounded-r-[13px]`) across every panel on all 10 styles. |
| **Role Tag Customisation** | Static `MENTOR` / `PARTICIPANT` pill could not be edited, moved, or hidden. | Wrapped in `<EditableSlot id="role-tag">` across all 10 designs — fully draggable, double-click editable, and deletable, persisted in `themeConfig.layout["role-tag"]`. |
| **Diagonal Circular Stamp (`SealBadge`)** | Long role names like `"PARTICIPANT"` overflowed outside the circular stamp. | `size-16` dashed circle with length-aware dynamic font scaling (`6.5px` / `7.5px` / `9px`) and `break-words` containment. |

---

## 8. Design Selection Guide for Event Organisers

- **Tech Hackathons & Developer Summits:** `Terminal` (monospace CLI aesthetic), `Generative` (Bauhaus geometric art), or `Roleblock` (high-visibility role banner for judges/mentors/volunteers).
- **Cultural Fests & Heritage Campus Events:** `Kaarigari` (golden kolam lattice on deep maroon) or `Editorial` (classic magazine spine on warm cream).
- **Workshops, Concerts & Demo Days:** `Stub` (perforated `ADMIT ONE` ticket stub), `Pass` (VIP backstage pass), `Sticker` (playful zine stickers), `Naam` (bold typography-first poster), or `Diagonal` (Swiss slash with scalloped seal).
- **Custom Branding:** Every design responds live to **Main colour**, **Second colour**, **Primary Logo**, **Partner & Sponsor Logos (up to 6)**, **Drag-and-Drop repositioning**, and **Inline Text Editing**.

---

## 9. Inline SVG Motif Architecture & Export Compatibility

All six decorative components added to `src/components/organiser/BadgePreview.tsx` are implemented as pure stateless React SVG/HTML components so they serialize deterministically in `takePicture()` (`html-to-image` / canvas PNG & PDF export) with zero external network requests:

| Helper Component | Used By | Geometry & Dynamic Props |
| :--- | :--- | :--- |
| `PunchSlot` | `naam`, `roleblock`, `pass` | Centered `48×8px` pill punch slot (`rounded-full`) mimicking physical lanyard card punches. |
| `HalftoneBurst` | `stub` | Procedurally generated `7×7` radial dot matrix (`viewBox="0 0 110 110"`) whose circle radii taper smoothly from `4.4` to `1.4` by Euclidean distance, tinted with `accentColor`. |
| `KolamMotif` | `kaarigari` | Concentric diamond lattice (`viewBox="0 0 120 120"`) with diagonal weave lines and accent anchor dots inspired by traditional South Indian kolam geometry, tinted with `accentColor`. |
| `BauhausMosaic` | `generative` | Full-bleed geometric header (`viewBox="0 0 320 132"`) composed of quarter-circle arcs, full circles, and color blocks dynamically painted with `primaryColor` and `accentColor`. |
| `WaveStrip` | `pass` | Full-width 16-peak zig-zag polyline (`viewBox="0 0 320 18"`, `preserveAspectRatio="none"`) separating the neon concert header from the holder credential area. |
| `SealBadge` | `diagonal` | `size-16` dashed circular seal with `overflow-hidden`, `break-words`, and dynamic 3-tier font scaling (`6.5px` / `7.5px` / `9px`) so long labels like `"PARTICIPANT"` stay cleanly centered. |

---

## 10. Persistence Schema & End-to-End Rendering Flow

```text
Organiser picks design (e.g., "kaarigari" or "diagonal") in DesignPicker
   │
   ▼
EventStudio updates look { badgeStyle, primaryColor, accentColor }
   │   + optional layout["role-tag"] = { x, y, text, hidden }
   │   + optional partnerLogos[] (up to 6)
   │
   ▼
POST /api/events  ──►  ThemeSchema.safeParse(themeConfig)
   │                    (validates all 16 BADGE_STYLES + layout bounds)
   │
   ▼
PostgreSQL `events.theme_config` (JSONB)
   │
   ├──► /app/organiser (EventList.tsx)
   │       Renders live 74×104px scaled <BadgeLanyard /> + <BadgePreview />
   │
   ├──► /participate/[eventId] (SentStep.tsx -> IdCard.tsx)
   │       Renders full-size approved badge with <BadgeLanyard /> + QR code
   │       (always enforces holder.fullNameEn — never preview name overrides)
   │
   └──► /verify/[cardId] & PDF/PNG Downloads (CardDownloads.tsx)
           Exports crisp high-DPI card with zero CORS tainting
```

### Edge Cases Verified
1. **Switching between any of the 10 designs in Event Studio:** Preserves user-dragged `layout` offsets, partner logos, and custom text stickers while smoothly switching visual frames and palettes.
2. **Deleting (`×`) the `role-tag` slot:** Sets `layout["role-tag"].hidden = true`; clicking **Reset layout** immediately restores the default `role-tag` visibility, position, and label.
3. **Long custom `role-tag` text (e.g., `"PARTICIPANT"`, `"CHIEF GUEST"`):** Stays contained inside `SealBadge` on `diagonal` and wraps cleanly across `naam`, `stub`, `editorial`, `kaarigari`, `roleblock`, `generative`, `terminal`, `sticker`, and `pass`.
4. **Legacy events stored before this PR:** Continue rendering `minimal`, `modern`, `classic`, `woven`, `arch`, and `bold` with zero visual or schema regressions.


