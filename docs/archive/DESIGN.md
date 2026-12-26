# PRAMAAN — Design & UX Specification

> **Goal:** A high-craft, hackathon-winning experience with two distinct visual layers:
> 1. **Wrapper / Marketing Landing Page (`/`)** — Storytelling, live interactive preview, Sarvam 11-product showcase, and **"Enter PRAMAAN"** CTA.
> 2. **PRAMAAN Platform (`/app/*`, `/participate/*`, `/verify/*`, `/agnipariksha/*`)** — Fast, mobile-first, print-ready ID cards and clean verification/scoreboard UI.

---

## 1. Wrapper / Marketing Landing Page (`/`)
**Owners:** Abhinav (Majority: Hero, Story, Interactive Flow, Sarvam Engine, CTA) + Harshita (10-Language Showcase, Safety/Privacy, FAQ, Footer)

### Required Sections
1. **Navbar:** PRAMAAN logo, quick links (`How it Works`, `Sarvam Engine`, `Agnipariksha`, `Safety`), and **"Enter PRAMAAN →"** button.
2. **Hero Section:**
   - Headline: *"ID cards and badges you create by talking — that get Indian names right."*
   - Subheadline: Speak in your own language or snap a letter. Dual-script card + QR verification in under 2 minutes.
   - Primary CTA: **"Enter PRAMAAN"** (routes to `/app/organiser` or `/participate/demo`).
   - Secondary CTA: **"View Agnipariksha Scoreboard"** (`/agnipariksha`).
3. **The Problem & Personal Story:** Why manual forms & misspelled Indian names fail at Indian colleges/events.
4. **6-Step Interactive Walkthrough:** Visual breakdown of Setup → Speak/Upload → Read-Back → Organiser Check → Dual-Script Card + QR → Ready-to-Post Share Kit.
5. **11 Sarvam Products Architecture Grid:** Visual map showing Core 6 + Add-On 5 (with "Removal Test" callout: without Sarvam, only a static card layout remains).
6. **10-Language Dual-Script Showcase:** Interactive preview showing a sample card switching across Hindi, Tamil, Telugu, Kannada, Malayalam, Bengali, Marathi, Gujarati, Punjabi, and Odia scripts.
7. **Safety & Privacy Guarantees:** No gov lookalikes, zero document retention, server-side QR, consent-first Agnipariksha.
8. **Agnipariksha Teaser + FAQ + Footer:** Live stats preview + link to GitHub repo & demo.

---

## 2. Core App Screens
- **Organiser Dashboard (`/app/organiser`):**
  - Event creator: 1-line prompt + logo upload + hashtag/handles → live card preview.
  - Review Queue: filterable list (`Pending`, `Flagged`, `Approved`, `Revoked`) showing exact mismatch reason (e.g., *Prism confidence 0.54: spoken "Karthik" vs doc "Kartik"*).
- **Participant Flow (`/participate/[eventId]`):**
  - Zero login, mobile-first.
  - Big mic button (20s timer) OR document photo upload.
  - Read-back step: plays Bulbul audio + shows extracted fields + "Confirm" or "Speak Correction" button.
- **Dual-Script Card & Social Kit:**
  - Card renders: Event logo, holder's name in **English** + **Native Script** (proper Noto Sans regional font fallbacks), role/college/fields, and QR code.
  - Downloadable PNG/PDF.
  - Ready-to-post kit: pre-written caption (toggle English / native language), **privacy-safe share image** (ID number & QR omitted), and 1-click **LinkedIn**, **X**, and **WhatsApp** share buttons.
- **Public QR Verification (`/verify/[cardId]`):**
  - Status badge (`VALID` green / `REVOKED` red / `EXPIRED` amber), issuer name & timestamp, dual-script name, and **"Hear this name"** audio button.
- **Agnipariksha (`/agnipariksha`):**
  - Public scoreboard table (Hear / Read / Write / Say pass rates by language), Gap Number highlight, consented failed-name → accepted-fix showcase, plus `/agnipariksha/submit` and `/agnipariksha/judge`.
