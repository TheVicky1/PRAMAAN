# PRAMAAN — Master Project Checklist

> **Timeline:** Dec 26 – Dec 29, 2026 (Freeze: Dec 29 6:00 PM IST; Submission: Dec 29 night)

---

## Phase 1: Foundation & Infra (Dec 26)
- [x] GitHub repo `TheVicky1/PRAMAAN` initialized with CI/CD (`CI Gate`, `Secret Scan`, `CodeQL`, `Conventional PR Title`, `PR Size & Hygiene`)
- [x] Branch ruleset `PRAMAAN - Protect Main` active
- [x] `docs/archive/*` master docs & `RULESET_ISSUE.md` merged to `main` (PR #7)
- [x] All 16 GitHub Issues (#8–#23) created, labeled, and assigned across Vicky, Abhinav, Harshita, and Mahak
- [x] Next.js + TypeScript + Tailwind scaffold + `src/types/pramaan.ts` shared contracts (Issue #8, PR #26)
- [x] Render PostgreSQL schema (`schema.sql`), migration runner, `render.yaml`, & `/api/health` configured (Issue #8, PR #26 — provision live Render DB & run `npm run db:migrate`)
- [x] Unified Sarvam SDK wrapper (`lib/sarvam/`) implemented with `reasoning_effort="none"` on 105B and Odia `or-IN`/`od-IN` handling (Issue #9, PR #27)
- [ ] Day-1 Smoke Tests (`npm run smoke:day1`):
  - [ ] 10 spoken intros in 3 languages (target: >=8/10)
  - [ ] 5 sample letters via Document AI (target: >=4/5)
  - [ ] 40 team/family names via Hear/Write/Say (measure rejection rate)

## Phase 2: Wrapper Marketing Page (Dec 26–27)
- [ ] Navbar + Hero section with **"Enter PRAMAAN"** CTA (Abhinav)
- [ ] Problem, personal story, 6-step walkthrough, 11-Sarvam-product grid (Abhinav)
- [ ] 10-language dual-script interactive showcase (Harshita)
- [ ] Safety/privacy section, Agnipariksha teaser, FAQ, Footer (Harshita)

## Phase 3: Core PRAMAAN App — Core 6 Sarvam Products (Dec 27–28)
- [x] Organiser Auth + Event CRUD + Prompt-to-Template (`105B`) + Gov-ID lookalike blocker (Issue #10)
- [ ] Organiser Dashboard + Review Queue UI (Harshita)
- [ ] Voice Intake Pipeline (`Saaras` → `105B` → `Mayura` → `Bulbul`) + Voice Correction Loop (Abhinav)
- [ ] Document Intake Pipeline (`Document AI` → immediate file delete → `Prism` match check) (Abhinav)
- [ ] Participant No-Login Mobile UI (`/participate/[eventId]`) (Harshita)
- [ ] Dual-Script Card Renderer + PNG/PDF Download (Harshita)
- [ ] Public QR Verification Page (`/verify/[cardId]`) with `valid`/`revoked` + "Hear this name" (Harshita)
- [ ] Public Event Page (`/event/[eventId]`) for social share links (Harshita)
- [ ] Ready-to-Post Social Kit (LinkedIn, X, WhatsApp + privacy-safe share image without ID/QR, linking to `/event/[eventId]`) (Harshita)

## Phase 4: Agnipariksha — Name Trial Suite (Dec 27–28)
- [ ] Consent-first Volunteer Submission Portal (`/agnipariksha/submit`) (Mahak)
- [ ] 4-Step Batch Runner (`Hear`, `Read`, `Write`, `Say`) + `105B` respelling proposer (Mahak)
- [ ] Owner Judgment UI ("That is my name") + Gap Number calculation (Mahak)
- [ ] Public Scoreboard (`/agnipariksha`) + Sarvam Feedback Form export (Mahak)
- [ ] Feed accepted pronunciation fixes back into PRAMAAN read-back (Abhinav + Mahak)

## Phase 5: Add-On 5 Sarvam Products (Dec 28 — Only if Core 6 is 100% solid)
- [ ] **Content Studio:** 10s consented voice cloning on `/verify/[cardId]` (Abhinav)
- [ ] **Token Factory:** Second-opinion model disagreement flagging (Abhinav)
- [ ] **Dictate:** Organiser spoken bulk roster import (Abhinav)
- [ ] **Voice Agents:** Event help-desk web widget (Mahak)
- [ ] **Cowork:** `/api/mcp` connector for organiser chat approvals (Vicky)

## Phase 6: 10-Language QA, Polish & Submission (Dec 28–29)
- [ ] Test & check off all 10 languages end-to-end (`hi`, `ta`, `te`, `kn`, `ml`, `bn`, `mr`, `gu`, `pa`, `od`)
- [ ] Verify every Sarvam product claimed in submission is visibly called in public code
- [ ] Verify zero secrets in repo, zero source document retention, gov-ID blocklist active, and no-login intake size/rate-limit guards active
- [ ] Fill in the team's 2-line real personal story (Section 1) for `/` and demo video intro
- [ ] Run 5-real-person live card test + capture raw footage on Dec 28
- [ ] Publish daily build social posts (`@SarvamAI`, `@SarvamForDevs`, `#SarvamYearEndHackathon`) via hackathon form
- [ ] Update `README.md` with setup steps, screenshots, language checklist, known issues, Agnipariksha stats
- [ ] Record <2 min real-footage Demo Video (personal story → voice intake + correction → doc upload + mismatch approval → QR verify + hear name → social share → Agnipariksha scoreboard)
- [ ] Submit Sarvam Feedback Form + Final Hackathon Update Form (same team name, all 4 emails)
