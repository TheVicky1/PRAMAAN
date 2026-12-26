# PRAMAAN — Design & UX Specification

> **Two Distinct Layers:**
> 1. **Wrapper / Marketing Landing Page (`/`)** — High-craft storytelling, personal story, 6-step interactive walkthrough, 11-product Sarvam architecture, 10-language live card preview, and prominent **"Enter PRAMAAN →"** CTA.
> 2. **PRAMAAN Platform (`/app/organiser`, `/event/[eventId]`, `/participate/[eventId]`, `/verify/[cardId]`, `/agnipariksha/*`)** — Mobile-first, zero-login participant intake, print-ready dual-script ID cards, and transparent public verification.

---

## 1. Wrapper / Marketing Landing Page (`/`)
**Owners:** Abhinav (`#20` — Hero, Story, Walkthrough, Sarvam Grid, CTA) + Harshita (`#15` — 10-Language Showcase, Safety/Privacy, FAQ, Footer)

### Section-by-Section Blueprint
1. **Top Navigation Bar:**
   - PRAMAAN monogram + wordmark.
   - Anchor links: `How It Works`, `Sarvam Engine`, `10 Languages`, `Agnipariksha`, `Safety`.
   - Primary CTA pill: **"Enter PRAMAAN →"** (`/app/organiser` or `/participate/demo`).
2. **Hero Section:**
   - Eyebrow badge: *Sarvam AI Year-End Hackathon · 10 Indian Languages · 11 Sarvam Products*.
   - Headline: *"ID cards and badges you create by talking — that get Indian names right."*
   - Subheadline: Speak for 20 seconds in your own language or snap an admission letter. Get a print-ready dual-script card, QR verification, and spoken name playback in under 2 minutes.
   - Dual CTAs: **"Enter PRAMAAN"** (primary) + **"View Agnipariksha Scoreboard"** (`/agnipariksha`, secondary).
3. **The Problem & Personal Story:**
   - Visual comparison: *Old Way (Google Forms → Messy CSV → Misspelled English-only Card → Unverifiable Printout)* vs. *PRAMAAN Way (20s Voice → Dual-Script Card + Bulbul Read-Back + Server-Verified QR)*.
   - Dedicated **Personal Story** callout card (filled by the team with a real, candid story of a misspelled name or badge queue).
4. **6-Step Interactive Walkthrough:**
   - `1. Setup` (1-line prompt + logo) → `2. Speak or Upload` (20s voice / photo) → `3. Read-Back` (Bulbul speaks, voice correction) → `4. Organiser Check` (Prism + Token Factory queue) → `5. Dual-Script Card + QR` → `6. Ready-to-Post Share Kit`.
5. **11 Sarvam Products Architecture Grid:**
   - Core 6 (`Saaras`, `Document AI`, `105B`, `Mayura`, `Prism`, `Bulbul`) + Add-On 5 (`Content Studio`, `Token Factory`, `Dictate`, `Voice Agents`, `Cowork`).
   - Prominent **"Removal Test"** callout box explaining why Sarvam is the core engine, not a wrapper.
6. **10-Language Dual-Script Interactive Showcase:**
   - Live card previewer with language pills (`हिन्दी`, `தமிழ்`, `తెలుగు`, `ಕನ್ನಡ`, `മലയാളം`, `বাংলা`, `मराठी`, `ગુજરાતી`, `ਪੰਜਾਬੀ`, `ଓଡ଼ିଆ`) dynamically switching the card's native script and Noto Sans regional typography.
7. **Safety & Privacy Guarantees:**
   - 4 clear cards: *No Government Lookalikes*, *Zero Document Retention*, *Server-Authoritative QR*, and *Consent-First Voice & Agnipariksha*.
8. **Agnipariksha Teaser, FAQ & Footer:**
   - Live summary metrics teaser linking to `/agnipariksha`, concise FAQ accordion, and footer links to GitHub repo & demo.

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
