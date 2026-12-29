# PRAMAAN — Product Requirements Document (PRD)

> **Project Name:** PRAMAAN (formerly working name *"Pehchaan"*)  
> **Event:** Sarvam AI Year-End Hackathon (Build: Dec 26 – Dec 29, 2026; Closes: Dec 30, 12:00 AM IST)  
> **Tracks:** **Open Initiative** (Primary) + **Beta Testers** (*Agnipariksha* Indian Name Benchmark)  
> **Core Thesis:** *"Tell us who you are, in your own language. You get an ID card with your name spelled and spoken the way you say it. Then we publish how often Sarvam's models get Indian names right, and how to fix the ones they miss."*

---

## 1. Executive Summary & Problem Statement

### Why Traditional ID Cards & Event Badges Fail in India
1. **Manual, Error-Prone Operations:** Colleges, hackathons, NGOs, and community events collect participant details through static web forms, export messy spreadsheets, and manually place text onto card templates one by one.
2. **Indian Names Get Mangled:** Volunteers mistype unfamiliar Indian names they hear over a desk. The same person receives inconsistent spellings across different cards. Cards are almost exclusively printed in English, erasing the holder's native script (Devanagari, Tamil, Telugu, Kannada, Malayalam, Bengali, Gujarati, Gurmukhi, Odia). At live events, hosts mispronounce names when reading off badges.
3. **Zero Verifiability:** Static printed or PNG badges cannot be verified at a venue gate. Security guards and desk volunteers have no instant, tamper-proof way to confirm whether a badge is authentic, expired, or revoked.

### How PRAMAAN Solves It
PRAMAAN replaces forms, spreadsheets, and guesswork with a **voice-first, dual-script, server-verified credentialing platform** paired with **Agnipariksha**, a public owner-judged benchmark of Indian names across Sarvam AI's speech, document, LLM, transliteration, verification, and TTS models.

---

## 2. Two Interlocking Halves

### Half A: PRAMAAN (The Platform)
1. **Wrapper / Marketing Experience (`/`):** Tells the story of misspelled Indian names, demonstrates the 6-step voice-to-card workflow, showcases all 11 Sarvam AI products, previews all 10 Indian scripts interactively, and routes users into the platform via **"Enter PRAMAAN"**.
2. **Organiser Flow (`/app/organiser` — Auth Protected):**
   - Organiser signs in and types a one-line prompt (e.g., *"blue badge for mentors with name, college and role"*), uploads an event logo, and sets event hashtags/handles.
   - `Sarvam 105B` generates the badge theme (`primaryColor`, `accentColor`, `badgeStyle`, `fields`), while an anti-impersonation guard blocks government ID lookalikes.
   - Organiser receives a shareable `/participate/[eventId]` link and manages a **Review Queue** of `flagged` / `pending` / `valid` / `revoked` cards.
3. **Participant Flow (`/participate/[eventId]` — Zero Login, Mobile-First):**
   - Participant selects one of **10 Indian languages** (`hi-IN`, `ta-IN`, `te-IN`, `kn-IN`, `ml-IN`, `bn-IN`, `mr-IN`, `gu-IN`, `pa-IN`, `od-IN`).
   - Speaks for ~20 seconds (`Saaras v4` codemix STT) **or** snaps/uploads an admission letter (`Document AI`).
   - `Sarvam 105B` (`reasoning_effort="none"`) structures the spoken/extracted details into card fields and asks follow-up questions for anything missing.
   - `Mayura` transliterates the participant's name into their native script and translates UI/captions.
   - `Bulbul v4-flash` reads the card back aloud; the participant confirms or **speaks a correction** without typing.
   - `Sarvam Prism` & `Token Factory` cross-check spoken vs. document details; mismatches or middle-band confidence scores are flagged for the organiser.
4. **Card + QR + Post Studio (`/post`) & Participant Accounts (`/app/participant`):**
   - Participant receives a print-ready **dual-script ID card** (English + native script + QR code) and can open **Post Studio** (`/post`) to speak for 20 seconds, generate 4 platform-ready captions (`story`, `proud`, `funny`, `thanks`), attach a photo or render an on-device video, preview the uncut post (`PostPreview`), and share to LinkedIn, X, WhatsApp, or Instagram without exposing the card ID or QR.
   - Participants can optionally sign in at `/app/participant` to save and revisit their claimed badges across devices.
5. **Public Verification Page (`/verify/[cardId]`) & Help Desk:**
   - Scanning the QR opens a server-authoritative verification page showing `VALID` / `REVOKED` / `EXPIRED`, the issuer's name and timestamp, dual-script name, a **"Hear this name"** button (Bulbul TTS with Agnipariksha pronunciation fixes), and the `HelpDesk` widget.

### Half B: Agnipariksha (The Indian Name Trial) & Naam Yatra (`/yatra`)
- **Dataset:** ~25 consented volunteers (~300 items across 5+ languages: own name, surname, parents' names, hometown, college, address), storing ground-truth English spelling, native-script spelling, and owner audio.
- **4-Step Evaluation Pipeline:**
  - **Hear (`Saaras`):** Transcribe spoken name in a sentence → compare against owner's spelling.
  - **Read (`Document AI`):** Extract name from a letter/form photo → exact match check.
  - **Write (`Mayura`):** Transliterate English → native script → back → owner-script match.
  - **Say (`Bulbul`):** Speak the name → **owner listens and taps "That is my name"** (`owner_passed`).
- **Naam Yatra (`/yatra`):** Interactive walkthrough showing visitors step-by-step where real Indian names change or break across `Mayura` (transliteration) and `Bulbul` (speech), backed by pre-recorded journeys and anonymous aggregate counts (`yatra_answers`).
- **The Gap Number:** Measures `%` of owner-rejected `"Say"` outputs that naive automated round-trip checks (TTS → STT → compare) marked as passing—proving why human-owner evaluation matters.
- **Closed-Loop Feedback:** `105B` proposes phonetic respellings for failed names; owner-confirmed fixes are stored in `pronunciation_fixes` and immediately improve PRAMAAN's live read-back, while full findings are exported to Sarvam's hackathon feedback form.

---

## 3. Judging Alignment (Five Core Questions — 90% of Final Score)

| Judging Question | PRAMAAN's Answer | Concrete Proof in Repo |
| :--- | :--- | :--- |
| **1. Does it work?** | Live Render URL where any stranger creates a dual-script card by voice in <2 minutes and verifies it via QR on any phone. | Complete Next.js App Router + Render Postgres + `/api/health` |
| **2. Sarvam Depth** | **Removal Test:** Remove Sarvam and PRAMAAN cannot hear, read, structure, transliterate, cross-check, or speak—only a static card layout & QR remain. All **11 Sarvam products** each power a real feature. | Unified `src/lib/sarvam/` SDK + API routes |
| **3. Usefulness** | Eliminates manual form/spreadsheet work, preserves Indian names in native script & accurate pronunciation, and provides instant QR verification. | Real participant testing + 25-volunteer Agnipariksha dataset |
| **4. Originality** | Scan of 1,579 Sarvam hackathon repos showed **zero** voice-first dual-script ID/badge systems and **zero** owner-judged name benchmarks. | Leads with voice + Indian names, not generic templates |
| **5. Polish** | Print-ready dual-script cards, clean mobile UX, structured documentation, automated CI/CD, and honest Agnipariksha metrics. | `CI Gate`, `TruffleHog`, `CodeQL`, `vitest` suites |

---

## 4. Sarvam AI Product Matrix (All 11 Products)

### Core 6 (MVP Critical Path)
1. **Saaras (`saaras:v4`)** — Codemix STT for voice intake, voice corrections, and Agnipariksha *Hear*.
2. **Document AI (`/doc-ai/v1`)** — Admission letter/form extraction (zero retention) and Agnipariksha *Read*.
3. **Sarvam 105B (`/v2/chat/completions`, `reasoning_effort="none"`)** — Speech-to-JSON structuring, prompt-to-template, social captions, and Agnipariksha respelling proposals.
4. **Mayura / Translate** — Dual-script name transliteration, UI/caption translation, and Agnipariksha *Write*.
5. **Sarvam Prism (`/v2/systemone`)** — Spoken-vs-document match & plausibility probability with 3-band human review routing.
6. **Bulbul (`bulbul:v4-flash`)** — Voice read-back (<2,500 chars), QR *"Hear this name"*, and Agnipariksha *Say*.

### Add-On 5 (Switched On Only When End-to-End Verified)
7. **Content Studio (`/voices/create`, `/voices/clone`)** — Consented sample stores a cloned voice id on the holder's card (`POST /api/voice-clone`). API only, no screen yet; `/verify/[cardId]` speaks the name with Bulbul.
8. **Token Factory** — Independent second open model; field disagreements with `105B` flag the card for organiser review.
9. **Dictate (`/v2/dictate`)** — Organiser speaks a multi-person roster in one go for batch review (`POST /api/dictate-roster`; API only, no screen yet).
10. **Voice Agents** — Web help-desk widget answering attendee status & badge pickup questions.
11. **Cowork (MCP Server `/api/mcp`)** — Organiser lists and approves pending cards directly from Cowork chat.

---

## 5. Non-Negotiable Safety, Privacy & Scope Guardrails
- **No Government Lookalikes:** Prompts/templates referencing Aadhaar, PAN, Passport, Voter ID, Driving Licence, or Ration Card are rejected (`400 GOV_ID_BLOCKED`).
- **Issuer Accountability:** Only authenticated organisers can create events and approve/revoke cards.
- **Zero Document Retention:** Uploaded source documents are deleted immediately in `try/finally` after extraction.
- **Server-Side QR Verification:** QR encodes only a random UUID; no PII inside the QR payload.
- **Consent-First Data:** Voice clips, voice clones, and public Agnipariksha examples require explicit opt-in.
- **Audience Focus:** Scoped to college events, hackathons, and community badges (bulk enterprise HR/printing out of scope).

---

## 6. Two-Minute Live Demo Storyboard (Submission Requirement)
1. **0:00–0:15 — Real Story:** One teammate on camera shares a true personal story of a misspelled name or badge queue.
2. **0:15–0:50 — Voice Intake & Correction:** Participant opens `/participate/[eventId]` on a phone, speaks in their own Indian language, hears Bulbul read the card back, and corrects one field by voice.
3. **0:50–1:10 — Document Upload & Organiser Review:** Another participant uploads an admission letter; the organiser reviews a flagged mismatch in `/app/organiser` (or via Cowork `/api/mcp`) and approves it.
4. **1:10–1:30 — QR Verification:** A phone scans the badge QR → `/verify/[cardId]` displays `VALID`, issuer metadata, and speaks the name aloud.
5. **1:30–1:40 — Post Studio & Share:** Holder opens `/post`, generates a privacy-safe post (no ID/QR), previews it, and opens LinkedIn/X/WhatsApp.
6. **1:40–1:58 — Agnipariksha & Naam Yatra:** Shows `/agnipariksha` scoreboard pass rates, the Gap Number, one real failing name, and the accepted respelling fix.
