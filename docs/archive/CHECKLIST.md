# PRAMAAN — Master Project Checklist

> **Timeline:** Dec 26 – Dec 29, 2026 (Code Freeze: Dec 29, 6:00 PM IST · Submission: Dec 29 Night · Closes: Dec 30, 12:00 AM IST)

---

## Phase 1: Foundation, CI/CD & Core Infrastructure (Dec 26)
- [x] GitHub repo `TheVicky1/PRAMAAN` initialized with CI/CD (`CI Gate`, `Node.js CI`, `Secret Scan (TruffleHog)`, `CodeQL (Actions)`, `Conventional PR Title`, `PR Size & Hygiene`, hardened `actionlint` fallback in PR #36)
- [x] Branch ruleset `PRAMAAN - Protect Main` active (`Default branch`, 1 approval, Squash merge, linear history)
- [x] `docs/archive/*` master specs & `RULESET_ISSUE.md` merged to `main` (PR #7, PR #24, PR #25, PR #29)
- [x] All 16 GitHub Issues (#8–#23) created, labeled, and assigned across Vicky, Abhinav, Harshita, and Mahak
- [x] Next.js 15 + TypeScript + Tailwind v4 + Vitest scaffold + `src/types/pramaan.ts` shared contracts (Issue #8, PR #26)
- [x] Render PostgreSQL 7-table schema (`schema.sql`), migration runner, `render.yaml`, & `GET /api/health` (Issue #8, PR #26 & #28)
- [x] Unified Sarvam SDK wrapper (`src/lib/sarvam/`) implemented with `reasoning_effort="none"` on 105B and Odia `or-IN`/`od-IN` handling (Issue #9, PR #27 & #28)
- [ ] Provision live Render Web Service + Render PostgreSQL and run `npm run db:migrate`
- [ ] Run Day-1 Smoke Tests (`npm run smoke:day1` + audio/doc checks per PRD Section 12):
  - [ ] Live API smoke check (`105B`, `Mayura`, `Prism`, `Bulbul`)
  - [ ] 10 spoken intros in 3 languages (target: ≥8/10)
  - [ ] 5 sample letters via Document AI (target: ≥4/5)
  - [ ] 40 team/family names via Hear/Write/Say (measure rejection rate)

## Phase 2: Wrapper / Marketing Landing Page (Dec 26–27)
- [x] Navbar + Hero section with **"Enter PRAMAAN →"** CTA (Abhinav, `#20`)
- [ ] Problem, personal story slot, 6-step interactive walkthrough, 11-Sarvam-product grid + Removal Test callout (Abhinav, `#20`): the 11 products are on `/`, the story and the 6-step walkthrough are not
- [ ] 10-language dual-script interactive showcase (Harshita, `#15`)
- [ ] Safety/privacy section, Agnipariksha teaser, FAQ, Footer + Platform App Shell `/app` (Harshita, `#15`)

## Phase 3: Core PRAMAAN App — Core 6 Sarvam Products (Dec 27–28)
- [x] Organiser Auth (`scrypt` + HMAC cookies), Event CRUD + Prompt-to-Template (`105B`), Card Approval APIs, Public `/api/verify/[cardId]`, & Gov-ID lookalike guard (Vicky, Issue #10, PR #30 & #35)
- [x] Organiser Dashboard (`/app/organiser`) + Prompt-to-Template Studio + Review Queue UI (Harshita, `#16`)
- [ ] Voice Intake Pipeline (`Saaras` → `105B` → `Mayura` → `pronunciation_fixes` → `Bulbul`) + Voice Correction Loop (Abhinav, `#12`)
- [ ] Document Intake Pipeline (`Document AI` → immediate `try/finally` file deletion → `Prism` match check → `Token Factory` consensus) (Abhinav, `#13`)
- [x] Participant No-Login Mobile UI (`/participate/[eventId]`) (Harshita, `#17`)
- [x] Participant sign-in + "My badges" (`/app/participant`) (Harshita, `#75`; needs the APIs from `#73`)
- [x] Dual-Script Card Renderer (`IdCard.tsx`) + PNG/PDF Download (Harshita, `#21`)
- [x] Public QR Verification Page (`/verify/[cardId]`) with `VALID`/`REVOKED`/`EXPIRED` + *"Hear this name"* (Harshita, `#21`)
- [x] Public Event Page (`/event/[eventId]`) + Ready-to-Post Social Kit (LinkedIn, X, WhatsApp + privacy-safe share image omitting ID/QR) (Harshita, `#21`)
- [x] Participant accounts: separate login, saving a badge with a signed claim token, and "My badges" APIs (`/api/participant/*`) (Abhinav for Vicky, `#73`)

## Phase 4: Agnipariksha — Indian Name Trial Suite (Dec 27–28)
- [x] Consent-first Volunteer Submission Portal (`/agnipariksha/submit`) (Harshita, `#18`)
- [x] 4-Step Batch Runner (`Hear`, `Read`, `Write`, `Say`) + `105B` respelling proposer (Mahak, `#22`)
- [x] Owner Judgment UI (`/agnipariksha/judge` — *"That is my name"*) + Gap Number calculation (Mahak, `#22`)
- [ ] Public Scoreboard (`/agnipariksha`) + Sarvam Feedback Report export (Mahak, `#23`)
- [ ] Confirm accepted respellings populate `pronunciation_fixes` and improve PRAMAAN read-back (Abhinav + Mahak)

## Phase 5: Add-On 5 Sarvam Products (Dec 28 — Only When Core 6 Is 100% Solid)
- [ ] **Content Studio:** 10s consented voice cloning on `/verify/[cardId]` (Abhinav, `#14`)
- [ ] **Token Factory:** Second-opinion model disagreement flagging in `/api/doc-intake` (Abhinav, `#13`)
- [ ] **Dictate:** Organiser spoken bulk roster import (`/api/dictate-roster`) (Abhinav, `#14`)
- [ ] **Voice Agents:** Event help-desk web widget + `/api/voice-agent/status` (Mahak, `#19`)
- [x] **Cowork:** `/api/mcp` MCP connector for organiser chat approvals (Vicky, Issue #11, PR #33 & #35)
- [x] Talking Post: voice API and on-device video maker, tested in desktop Chrome, real phone still to check (Abhinav, `#74`)
- [x] Moving Post: Picture or Video choice in the post studio, tested in desktop Chrome, real phone still to check (Abhinav, `#82`)

## Phase 6: 10-Language QA, Polish & Submission (Dec 28–29)
- [ ] Test & check off all 10 languages end-to-end (`hi-IN`, `ta-IN`, `te-IN`, `kn-IN`, `ml-IN`, `bn-IN`, `mr-IN`, `gu-IN`, `pa-IN`, `od-IN`/`or-IN`) (Mahak, `#19`)
- [ ] Verify every Sarvam product claimed in submission is visibly called in public code
- [ ] Verify zero secrets in repo, zero source document retention, gov-ID blocklist active, and no-login intake size/rate-limit guards active
- [ ] Fill in the team's 2-line real personal story (Section 1) for `/` and demo video intro
- [ ] Run 5-real-person live card test + capture raw footage on Dec 28
- [ ] Publish daily build social posts (`@SarvamAI`, `@SarvamForDevs`, `#SarvamYearEndHackathon`) via hackathon form
- [ ] Update `README.md` with live Render URL, screenshots, 10-language checklist, known issues, and Agnipariksha results
- [ ] Record <2 min real-footage Demo Video (0:00–0:15 story → 0:15–0:50 voice intake + correction → 0:50–1:10 doc upload + mismatch approval → 1:10–1:30 QR verify + hear name → 1:30–1:40 social share → 1:40–1:58 Agnipariksha scoreboard)
- [ ] Submit Sarvam Feedback Form + Final Hackathon Update Form (same team name, all 4 registered emails) + Discord final submission
