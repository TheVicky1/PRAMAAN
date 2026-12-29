# Organiser Studio Overhaul: Interactive Badge Preview Editor, Hanging Lanyard, Multi-Partner Logos, Share Settings Modal & Role Isolation

- **Author:** Vicky Patel (`@TheVicky1`)
- **Branch:** `fix/smoke-test-hardening` (PR [#100](https://github.com/TheVicky1/PRAMAAN/pull/100))
- **Primary Routes Touched:** `/app/organiser/events/new`, `/participate/[eventId]`, `/app/participant`, `/verify/[cardId]`, `/api/auth/*`, `/api/participant/*`, `/api/events`, `/api/verify/[cardId]`, `/api/mcp`
- **Verification Status:** `npm run lint` (0 errors), `npm run typecheck` (0 errors), `npm test` (58 test files, 1,019/1,019 tests passed), verified live on `http://localhost:3006` against local PostgreSQL 17.

---

## 1. Executive Summary & Problem Context

After deploying and testing the core PRAMAAN event-creation and participant badge flows locally (starting with a real test event, *Anvil Hackathon*), several high-impact usability, visual-polish, sharing, and role-isolation gaps surfaced during end-to-end walkthroughs:

1. **Rigid Badge Layout:** Organisers could pick a preset theme (`Marigold weave`, `Peacock arch`, `Midnight`, etc.) and fields (`College`, `Role`), but could not nudge individual elements, rename labels inline, hide unwanted items, or add quick custom text callouts without leaving PRAMAAN for Figma or Canva.
2. **Flat Preview Feel:** The ID card preview looked like a flat rectangle rather than a physical conference/hackathon badge hanging from a lanyard.
3. **Single-Logo Constraint:** Real college hackathons and community events feature multiple co-hosts, sponsors, and community partners, yet the organiser form only supported one static logo that could not be repositioned.
4. **No Organiser Control Over Participant Sharing:** Organisers had no way to toggle **LinkedIn** or **X** sharing on/off per event, nor provide a starter **Post message** template that participants could customize.
5. **Broken LinkedIn Composer Prefill:** Clicking **LinkedIn** from `SocialShareKit` used LinkedIn's older `/sharing/share-offsite/?url=...` endpoint, which opened an empty *"Share your thoughts..."* box and failed to render an OpenGraph preview on `localhost`.
6. **Cluttered Approved Badge Page:** On `/participate/[eventId]`, once a badge was approved, status copy, download buttons, `SaveBadge`, `HelpDesk`, and `SocialShareKit` were unevenly stacked in a lopsided 2-column layout.
7. **Perceived Organiser/Participant Dashboard Overlap:** Testing both roles in one browser left both `pramaan_session` and `pramaan_participant` cookies active simultaneously, and the top navbar (`SiteHeader`) displayed `Organisers` on participant pages and `My badges` on organiser pages.

This document records **what** was built, **how** every piece works internally, **why** each architectural decision was taken, **what impact it creates for organisers and participants**, and **how every edge case was validated**.

---

