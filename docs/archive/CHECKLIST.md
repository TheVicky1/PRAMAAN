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
- [x] Hero section with 3D engraved campus + **"Enter PRAMAAN"** CTA (Harshita, `#15`)
- [x] 11-Sarvam-product grid + Removal Test callout (`SarvamSection`) & name-break preview (`NameBreaks`) (Abhinav, `#20`)
- [x] 10-language dual-script interactive showcase (`LanguageShowcase`) (Harshita, `#15`)
- [x] Share preview, Safety/privacy section, FAQ, Footer + Platform App Shell `/app` (Harshita, `#15`)

## Phase 3: Core PRAMAAN App — Core 6 Sarvam Products (Dec 27–28)
- [x] Organiser Auth (`scrypt` + HMAC cookies), Event CRUD + Prompt-to-Template (`105B`), Card Approval APIs, Public `/api/verify/[cardId]`, & Gov-ID lookalike guard (Vicky, Issue #10, PR #30 & #35)
- [x] Organiser Dashboard (`/app/organiser`) + Prompt-to-Template Studio + Review Queue UI (Harshita, `#16`)
- [x] Voice Intake Pipeline (`Saaras` → `105B` → `Mayura` → `pronunciation_fixes` → `Bulbul`) + Voice Correction Loop + Signed `draftToken` Confirm (Abhinav, `#12`)
- [x] Document Intake Pipeline (`Document AI` → immediate `try/finally` file deletion → `Prism` match check → `Token Factory` consensus) (Abhinav, `#13`)
- [x] Participant No-Login Mobile UI (`/participate/[eventId]`, `/participate/demo`) (Harshita, `#17`)
- [x] Participant sign-in + "My badges" (`/app/participant`) + APIs (`/api/participant/*`) (Harshita & Abhinav for Vicky, `#73`, `#75`)
- [x] Dual-Script Card Renderer (`IdCard.tsx`) + PNG/PDF Download (Harshita, `#21`)
- [x] Public QR Verification Page (`/verify/[cardId]`) with `VALID`/`REVOKED`/`EXPIRED` + *"Hear this name"* (`/api/verify/[cardId]/audio`) (Harshita, `#21`, PR `#61`)
- [x] Public Event Page (`/event/[eventId]`) + Post Studio (`/post`, 4 angles, Talking/Moving Post, `PostPreview`) (Harshita, Abhinav & Mahak, `#21`, `#72`, `#74`, `#82`, PR `#94`)

## Phase 4: Agnipariksha — Indian Name Trial Suite (Dec 27–28)
- [x] Consent-first Volunteer Submission Portal (`/agnipariksha/submit`) (Harshita, `#18`)
- [x] 4-Step Batch Runner (`Hear`, `Read`, `Write`, `Say`) + `105B` respelling proposer (Mahak, `#22`)
- [x] Owner Judgment UI (`/agnipariksha/judge` — *"That is my name"*) + Gap Number calculation (Mahak, `#22`)
- [x] Public Scoreboard (`/agnipariksha`) + Sarvam Feedback Report export (`/api/agnipariksha/report`) + Naam Yatra (`/yatra`) (Mahak, `#23`, `#57`, PR `#65`)
- [ ] Confirm accepted respellings populate `pronunciation_fixes` and improve PRAMAAN read-back (Abhinav + Mahak)

## Phase 5: Add-On 5 Sarvam Products (Dec 28 — Only When Core 6 Is 100% Solid)
- [x] **Content Studio:** consented voice cloning API (`src/lib/sarvam/voices.ts`, `/api/voice-clone`) stores a voice id on the card; API only, no screen yet, and `/verify/[cardId]` still speaks with Bulbul (Abhinav, `#14`)
- [x] **Token Factory:** Second-opinion model disagreement flagging in `/api/doc-intake` (`src/lib/sarvam/token-factory.ts`) (Abhinav, `#13`)
- [x] **Dictate:** Organiser spoken bulk roster import (`/api/dictate-roster`, `src/lib/sarvam/dictate.ts`); API only, no screen yet (Abhinav, `#14`)
- [x] **Voice Agents:** Event help-desk web widget (`HelpDesk.tsx`) + `/api/voice-agent/status` & `/session/[...path]` (Mahak, `#19`; one live call verified on the deployed site on 29 Dec, see `docs/Mahak/issue-19.md`)
- [x] **Cowork:** `/api/mcp` MCP connector for organiser chat approvals (Vicky, Issue #11, PR #33 & #35)
- [x] Talking Post: voice API and on-device video maker, tested in desktop Chrome, real phone still to check (Abhinav, `#74`)
- [x] Moving Post: Picture or Video choice in the post studio, tested in desktop Chrome, real phone still to check (Abhinav, `#82`)
- [x] Story video: 12 seconds with music, made from the person's own post on their device, tested in desktop Chrome, real phone still to check (Abhinav)

## Phase 6: 10-Language QA, Polish & Submission (Dec 28–29)
- [ ] Test & check off all 10 languages end-to-end (`hi-IN`, `ta-IN`, `te-IN`, `kn-IN`, `ml-IN`, `bn-IN`, `mr-IN`, `gu-IN`, `pa-IN`, `od-IN`/`or-IN`) (Mahak, `#19`). Run on 29 Dec: 8 of 10 pass. Telugu and Malayalam are open, see `docs/Mahak/issue-19.md`
- [ ] Verify every Sarvam product claimed in submission is visibly called in public code
- [ ] Verify zero secrets in repo, zero source document retention, gov-ID blocklist active, and no-login intake size/rate-limit guards active
- [ ] Fill in the team's 2-line real personal story (Section 1) for `/` and demo video intro
- [ ] Run 5-real-person live card test + capture raw footage on Dec 28
- [ ] Publish daily build social posts (`@SarvamAI`, `@SarvamForDevs`, `#SarvamYearEndHackathon`) via hackathon form
- [ ] Update `README.md` with live Render URL, screenshots, 10-language checklist, known issues, and Agnipariksha results
- [ ] Record <2 min real-footage Demo Video (0:00–0:15 story → 0:15–0:50 voice intake + correction → 0:50–1:10 doc upload + mismatch approval → 1:10–1:30 QR verify + hear name → 1:30–1:40 social share → 1:40–1:58 Agnipariksha scoreboard)
- [ ] Submit Sarvam Feedback Form + Final Hackathon Update Form (same team name, all 4 registered emails) + Discord final submission
