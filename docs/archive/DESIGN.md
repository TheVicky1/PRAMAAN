# PRAMAAN — Design & UX Specification

> **Two Distinct Layers:**
> 1. **Wrapper / Marketing Landing Page (`/`)** — 3D engraved campus scene, 10-language live card preview, share-post preview, safety guarantees, FAQ, and prominent **"Enter PRAMAAN →"** CTA.
> 2. **PRAMAAN Platform (`/app`, `/app/organiser`, `/app/participant`, `/event/[eventId]`, `/participate/[eventId]`, `/verify/[cardId]`, `/post`, `/yatra`, `/agnipariksha/*`)** — Mobile-first, zero-login participant intake, print-ready dual-script ID cards, and transparent public verification.

---

## 1. Wrapper / Marketing Landing Page (`/`)
**Final Shipped UI (`src/app/page.tsx`):** Harshita's 3D engraved campus experience (`#15`, `Hero.tsx`, `LanguageShowcase.tsx`, `SharePost.tsx`, `SafetySection.tsx`, `FaqFooter.tsx`), styled with `Yatra One` (`font-display`), `Anek Latin` (`font-brand`), and regional `Noto Sans` faces (`font-native` in `src/lib/fonts.ts`).

### Section-by-Section Blueprint
1. **Hero & 3-Step Campus Walkthrough (`Hero.tsx` + `campus/CampusScene.tsx`):**
   - Engraved 3D campus on marigold (`bg-signal`) with top nav (`Languages`, `Share`, `Safety`, `Questions`, `Open app`).
   - Headline: *"Say your name. Wear it right."* with CTAs **"Enter PRAMAAN"** (`/app/organiser`) and **"See the name test scores"** (`/agnipariksha`).
   - Scroll-linked 3D camera moves across 3 steps: **Say it**, **Wear it**, **Post it**.
2. **10-Language Dual-Script Interactive Showcase (`LanguageShowcase.tsx`):**
   - Native radio group across all 10 languages (`हिन्दी`, `தமிழ்`, `తెలుగు`, `ಕನ್ನಡ`, `മലയാളം`, `বাংলা`, `मराठी`, `ગુજરાતી`, `ਪੰਜਾਬੀ`, `ଓଡ଼ିଆ`) with a 3D-tilting dual-script sample badge.
3. **Share Post Preview (`SharePost.tsx`):**
   - Demonstrates how a confirmed badge becomes a privacy-safe LinkedIn / WhatsApp / X post (omitting QR and ID number).
4. **Safety & Privacy Guarantees (`SafetySection.tsx`):**
   - 4 product-UI cards: *Copy a government ID*, *Keep your documents*, *Put your details in the QR code*, and *Use your voice without asking*.
5. **FAQ & Closing-Night Campus Footer (`FaqFooter.tsx`):**
   - Native `<details name="faq">` accordion and night-time 3D campus engraving.

### Shared Platform Chrome (`AppShell`, `SiteHeader`, `MeStrip`)
- `AppShell.tsx` & `SiteHeader.tsx`: Consistent marigold header and navigation across `/app/*`, `/participate/*`, `/post`, `/yatra`, and `/agnipariksha/*`.
- `MeStrip.tsx`: Persistent client-side status strip (`pramaan-me`) showing active badge status (`pending`/`flagged`/`valid`) across pages, with a **"Not you?"** reset button (`forget.ts`).
- `HelpDesk.tsx`: Embedded on `SentStep.tsx` and `/verify/[cardId]` for card approval & pickup Q&A.

---

## 2. Core Platform Screens

### A. Organiser Studio (`/app/organiser`)
- Auth-protected sign-in / register screen.
- **Event Creator:** 1-line prompt input, logo URL/upload, hashtag, social handles, live generated `themeConfig` preview, and clear inline error banner if `GOV_ID_BLOCKED` triggers.
- **Shareable Link Card:** Copies `/participate/[eventId]` and displays event QR.
- **Review Queue:** Tabbed filter (`Flagged`, `Pending`, `Valid`, `Revoked`) showing `prismConfidence` badge, `flagReasons[]`, and 1-click **Approve** / **Revoke** buttons.

### B. Participant Flow (`/participate/[eventId]` — Zero Login, Mobile-First)
- **Step 1 — Language Selector:** Native-script pills for all 10 languages.
- **Step 2 — Voice or Document Input:** Large hold/tap mic recorder (20s timer) OR admission letter photo/PDF uploader (max 5 MB).
- **Step 3 — Read-Back & Voice Correction:** Auto-plays Bulbul audio, displays extracted English + native-script fields, and offers **"Looks Good"** or **"Speak a Correction"**.

### C. Dual-Script ID Card, QR Verification (`/verify/[cardId]`) & Social Kit
- **ID Card (`IdCard.tsx`):** Event logo, theme colors, holder name in **English + Native Script**, role/college fields, QR code (`/verify/[cardId]`), and PNG/PDF download.
- **Public Verification (`/verify/[cardId]`):** Status pill (`VALID` green / `REVOKED` red / `EXPIRED` amber), issuer name & timestamp, dual-script name, and **"Hear this name"** button.
- **Ready-to-Post Social Kit (`SocialShareKit.tsx`):** Privacy-safe share image (**ID number & QR omitted**), English/native caption toggle, and pre-filled **LinkedIn**, **X**, and **WhatsApp** share links pointing to `/event/[eventId]` (never `/verify/[cardId]`).

### D. Agnipariksha (`/agnipariksha`, `/submit`, `/judge`)
- **Submit (`/agnipariksha/submit`):** Consent-first form (~12 items per volunteer) with explicit opt-in checkboxes.
- **Judge (`/agnipariksha/judge`):** Owner listens to Bulbul audio and taps **"That is my name"** or **"Needs fix"**, then confirms 105B's suggested respelling.
- **Scoreboard (`/agnipariksha`):** Step-by-step & per-language pass rates, **Gap Number** highlight, consented failing-name → accepted-fix table, and **Export Sarvam Feedback Report**.

### E. Post Studio (`/post`), Participant Locker (`/app/participant`) & Naam Yatra (`/yatra`)
- **Post Studio (`/post`):** Guided 4-step studio (`TalkStep` → `QuestionStep` → `ChooseStep` → `FinishStep`) supporting 4 angles, language voices from `voicesFor` (`english` and `native`; `mixed` for Hindi only), photo upload, on-device canvas video (`MovingPost`, `TalkingPost`), and uncut `<dialog>` preview (`PostPreview.tsx`).
- **Participant Locker (`/app/participant`):** Optional sign-in to view claimed badges and open the badge-linked Post Studio (`/app/participant/post/[cardId]`).
- **Naam Yatra (`/yatra`):** Interactive station map (`RouteMap`, `StationBoard`, `OnePersonBadge`, `Homecoming`) showing where Indian names change or break across AI steps.

---

## 3. Typography, Accessibility & Motion Standards
- **Unified Script Stack (`src/lib/fonts.ts`):** `Yatra One` (`--font-yatra`) for display headings, `Anek Latin` (`--font-anek-latin`) for UI copy, and 9 regional `Noto Sans` faces (`--font-native` stack) with `adjustFontFallback: false` and `unicode-range` subsetting so each script downloads only when rendered.
- **HTML `lang` Tags (`src/lib/languages.ts`):** `htmlLang()` maps `od-IN` → `or` in DOM `lang` attributes so screen readers and font shaping select Odia accurately.
- **Reduced Motion & WebGL Fallback:** Respects `prefers-reduced-motion` (disabling 3D camera flight, badge spin, and FAQ transitions) and falls back to engraved still `.webp` art when WebGL 2 is unavailable.
- **Keyboard & Contrast:** Native `<fieldset>` radio groups (`LanguageShowcase`), native `<details name="faq">` accordions (`FaqFooter`), `Escape`-dismissible modals (`EventStudio`, `PostPreview`), SSR `<h1>` landmarks on all routes including `/app/participant`, and high-contrast `outline-cobalt` / `outline-ink` focus rings (`FOCUS` token).

---

## 4. Badge Preview Editor, Lanyard & 3-Band Participant Layout
- **Interactive Badge Preview Editor (`EditableSlot.tsx`, `BadgePreview.tsx`):** Organisers in `/app/organiser/events/new` can drag any badge element (primary logo, up to 6 partner/sponsor logos, event title, name block, dynamic fields, issuer line, and custom text stickers) using pointer events with `touch-none` mobile protection and `onPointerCancel` cleanup. Double-clicking edits preview text, and `×` hides optional elements. Preview edits on the sample name (`layout.name.text`) are strictly isolated to preview mode (`!holder`) so issued participant badges always render the real holder's name.
- **Theme-Matched Hanging Lanyard (`BadgeLanyard.tsx`):** Pure inline SVG lanyard strap, metal crimp, swivel clasp, and badge slot hole tinted with `themeConfig.primaryColor` and `themeConfig.accentColor`, rendered consistently across Event Studio preview, issued `IdCard`, and `SharePicture` PNG exports.
- **Multi-Partner Logo Alignment (`LogoPicker.tsx`, `EventStudio.tsx`):** Supports 1 primary event logo (`events.logo_url`) plus up to 6 partner/sponsor logos (`themeConfig.partnerLogos`). Removing a partner logo automatically re-indexes saved `partner-logo:<index>` coordinates by URL and prunes orphaned layout keys.
- **3-Band Approved Participant Page (`SentStep.tsx`, `SocialShareKit.tsx`):** Organizes the post-approval experience into three balanced visual bands:
  1. **Band 1 (Hero):** Two-column grid pairing status/actions (`Make your post`, `My badges`, `Save your badge` card) on the left with the lanyard-mounted official `IdCard` + PDF/PNG download actions on the right.
  2. **Band 2 (Ready-to-Post Share Kit):** Full-width framed card housing `SharePicture` (with lanyard, zero QR/PII), language toggle, prefilled caption box (seeded from `themeConfig.shareConfig.postMessage`), and organiser-controlled LinkedIn/X/WhatsApp buttons with automatic PNG download.
  3. **Band 3 (Help Desk & Secondary Action):** Dedicated support/footer band keeping the primary badge and share actions uncluttered.
