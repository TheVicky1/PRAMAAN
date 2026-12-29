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

