# PRAMAAN — Product Requirements Document (PRD)

> **Working Name:** PRAMAAN (formerly "Pehchaan")  
> **Hackathon:** Sarvam AI Year-End Hackathon (Dec 26 – Dec 29, 2026; closes Dec 30, 12:00 AM IST)  
> **Tracks:** Open Initiative (primary, with social posting) + Beta Testers (Agnipariksha name-testing evidence)  
> **Team (4):** Vicky (`TheVicky1`), Abhinav (`OfficialAbhinavSingh`), Harshita (`CodedStars-hub`), Mahak (`mahakagarwal7`)

---

## 1. Problem Statement
1. **Manual ID/badge creation is slow:** Colleges, hackathons, and NGOs collect Google Forms, clean spreadsheets, and manually lay out badges.
2. **Indian names get mangled:** Volunteers mistype spoken names, cards only show English (not the holder's native script), and event hosts mispronounce names.
3. **No verification:** Printed or static badges cannot be verified for authenticity or validity (`valid` / `expired` / `revoked`).

## 2. Solution Overview: Two Interlocking Halves

### A. PRAMAAN (The Platform)
1. **Wrapper / Marketing Landing Page (`/`):** Explains the problem, personal story, live workflow, 11-product Sarvam architecture, and Agnipariksha findings, with a prominent **"Enter PRAMAAN"** CTA into the platform.
2. **Organiser Flow (`/app/organiser`):**
   - Signed-in organiser describes the card in one line (e.g., *"blue badge for mentors with name, college and role"*), uploads a logo, sets event hashtags/handles, and gets a shareable participant link.
   - Reviews flagged cards (missing fields, spoken-vs-document mismatches, low Prism confidence, Token Factory disagreements) and approves or revokes them.
3. **Participant Flow (`/participate/[eventId]` — No Login Required):**
   - Selects one of **10 Indian languages** (`hi-IN`, `ta-IN`, `te-IN`, `kn-IN`, `ml-IN`, `bn-IN`, `mr-IN`, `gu-IN`, `pa-IN`, `od-IN` / `or-IN`).
   - Speaks details for ~20 seconds (`Saaras v4`) **or** uploads an admission letter/form (`Document AI`).
   - `Sarvam 105B` (`reasoning_effort="none"`) extracts structured fields and asks for anything missing.
   - `Mayura` transliterates the name into the holder's native script and translates UI/read-back text.
   - `Bulbul v4-flash` reads the card back aloud; participant confirms or corrects by voice.
   - Receives dual-script ID card (English + native script) + QR code + ready-to-post social kit (LinkedIn, X, WhatsApp) with privacy-safe share image (no ID number or QR).
4. **Public Verification (`/verify/[cardId]`):**
   - Anyone scanning the QR code sees issuer, issue date, status (`valid` / `expired` / `revoked`), and a **"Hear this name"** button (Bulbul TTS or consented Content Studio voice clone).

### B. Agnipariksha (The Indian Name Trial)
- **Dataset:** ~25 consented volunteers (~300 items across 5+ languages: own name, surname, parents' names, hometown, college, address).
- **4 Tests:**
  - **Hear (`Saaras`):** Transcribe spoken name in a sentence → compare to owner's spelling.
  - **Read (`Document AI`):** Extract name from photo/letter → exact match check.
  - **Write (`Mayura`):** Transliterate English → native script → back → owner-approved script check.
  - **Say (`Bulbul`):** Speak the name → **owner listens and taps "That is my name"** (also computes the **Gap Number**: how many owner-rejected pronunciations passed naive automated round-trip checks).
- **Output:** Public scoreboard (`/agnipariksha`), 105B-assisted pronunciation respelling fix list (fed back into PRAMAAN), and Sarvam feedback form submission.

## 3. Sarvam AI Product Map (All 11 Products)

### Core 6 (Must work end-to-end first)
| Product | Role in PRAMAAN | Role in Agnipariksha |
| :--- | :--- | :--- |
| **Saaras (`saaras:v4`)** | Speech-to-text (codemix) for intake & voice corrections | "Hear" test |
| **Document AI (`/doc-ai/v1`)** | Extracts fields from letters/forms (file deleted immediately after) | "Read" test |
| **Sarvam 105B (`/v2/chat/completions`)** | Speech → JSON fields, prompt → template, ready-post caption (`reasoning_effort="none"`) | Proposes respellings for failed names |
| **Mayura / Translate** | Dual-script name transliteration & UI/caption translation | "Write" test |
| **Sarvam Prism (`/v2/systemone`)** | Yes/No + probability for spoken-vs-doc match & field plausibility | Judges spelling variants |
| **Bulbul (`bulbul:v4-flash`)** | Voice read-back (<2500 chars) & "Hear this name" on verify page | "Say" test |

### Add-On 5 (Enabled only when working end-to-end)
1. **Content Studio (`/voices/create`, `/voices/clone`):** 10s consented voice sample → verification page speaks name in holder's own voice.
2. **Token Factory:** Second open model independently extracts fields; disagreements with 105B flag the card for organiser review.
3. **Dictate (`/v2/dictate`):** Organiser speaks a full roster in one go ("add 12 mentors: ...") → clean roster to review.
4. **Voice Agents:** Web help-desk widget on event page ("Is my card approved? Where do I collect my badge?").
5. **Cowork (MCP Server):** `/api/mcp` connector so organisers can manage/approve pending cards from Cowork chat.

## 4. Safety & Privacy Rules (Non-Negotiable)
1. **No government lookalikes:** Prompt/template generator rejects Aadhaar, PAN, passport, voter ID, and driving licence designs.
2. **Issuer accountability:** Only signed-in organisers can create events and approve/revoke cards.
3. **Server-side QR verification:** QR encodes only a random `cardId`, never PII.
4. **Zero document retention:** Uploaded letters/photos are deleted immediately after Document AI extraction.
5. **Consent-gated voice & Agnipariksha:** Voice clips and volunteer names are stored/published only with explicit consent.
