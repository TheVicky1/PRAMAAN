# Issue #15: Marketing Page Sections & Platform App Shell

- **Issue:** [#15](https://github.com/TheVicky1/PRAMAAN/issues/15)
- **PR:** [#45](https://github.com/TheVicky1/PRAMAAN/pull/45)
- **Assignee:** Harshita Gupta (`@CodedStars-hub`)
- **Labels:** `priority:P0`, `area:frontend`, `owner:Harshita`
- **Status:** Implemented, awaiting review

---

## 1. Objective & Context
Completes the lower half of the marketing page (`/`) alongside Abhinav's sections (#20), and adds the shared frame for platform pages under `/app`.

## 2. Files Created & Modified

| File | Purpose |
| :--- | :--- |
| `src/components/marketing/LanguageShowcase.tsx` | Interactive 10-language dual-script badge preview |
| `src/components/marketing/language-samples.ts` | Fictional sample name, role, city and likely misspellings per language |
| `src/components/marketing/sample-qr.ts` | Pre-generated QR path encoding the public repo URL |
| `src/components/marketing/SafetySection.tsx` | Four safety guarantees, each shown with product UI |
| `src/components/marketing/FaqFooter.tsx` | FAQ accordion and site footer |
| `src/components/marketing/Hero.tsx` | Navigation, headline and the three steps (say it, wear it, post it) over the live campus |
| `src/components/marketing/SharePost.tsx`, `tilt.ts` | Badge-to-post preview for LinkedIn, WhatsApp and X; pointer tilt |
| `src/components/marketing/campus/` | Live 3D campus: `CampusScene.tsx` (component), `engine.ts` (camera, animation), `shaders.ts` (engraving), `live-print.ts` (letters and screens) |
| `public/art/*.mesh`, `*-ink.webp` | The two 3D models (about 1.2 MB each, gzipped) and their printed textures |
| `public/art/*.webp` | Campus engravings used as stills and close-ups |
| `package.json` | Adds `three` and `@types/three`, same versions as #20 |
| `next.config.ts` | Allows image quality 90 for the drawings |
| `src/components/app/AppShell.tsx`, `platform-links.ts` | Shared platform header, navigation and content frame |
| `src/app/app/layout.tsx`, `src/app/app/page.tsx` | Applies the shell to `/app/*`; `/app` start page |
| `src/app/not-found.tsx` | 404 page in the platform frame |
| `src/lib/fonts.ts` | Yatra One, Anek Latin and nine regional Noto Sans faces |
| `src/app/globals.css`, `src/app/layout.tsx` | Brand tokens and font variables |
| `src/app/page.tsx` | Mounts the hero and the new sections; replaces the placeholder hero |
| `vitest.config.ts` | Compiles JSX so components can be tested |
| `tests/issue-15-marketing.test.ts` | 17 tests |

## 3. Architecture & Implementation Details
- **Visual direction:** an original engraving of a hackathon registration desk on a modern Indian university campus (glass classrooms, brick auditorium, computing tower), on marigold. The page ends on a second drawing of the campus on closing night: an open-air stage, empty chairs with lanyards left on them, a chai kiosk and string lights. The palette is marigold, brick red, peacock, pink and indigo, and a printed border divides the sections.
- **Platform frame:** the same marigold header, printed border and hand-drawn edges as the marketing page, on a quiet paper background so forms and tables stay readable. The start page gives each area its own close-up drawing.
- **Live 3D campus:** the engraving is drawn in real time. In the hero, the campus builds itself outwards from the registration desk, letter blocks in Indian scripts rise from the microphone, and scrolling flies the camera to the mic, the badges and the finished post. In the footer, lamps switch on, the stage screen says "see you again" in ten languages, and clicking the sky sets off fireworks. It pauses off screen and lowers its resolution on slower devices. The footer model loads only when the visitor gets close.
- **One screen per section:** `.screen` makes each section full width and exactly one screen tall from 1024 x 608px. Type scales up on large monitors. Languages, share, FAQ and footer run longer on phones.
- **Share preview:** follows the privacy rules for #21. The picture leaves out the QR code and card number.
- **Typography:** `font-display` (Yatra One) for headlines. `font-brand` (Anek Latin) for the interface. `font-native` is a single stack of regional Noto Sans faces. Each face has its own `unicode-range`, so a font file downloads only when its script is on screen.
- **Showcase:** a native radio group, so arrow keys and screen readers work without custom code. The badge swings once per change.
- **FAQ:** native `<details name="faq">`, so it works without JavaScript and keeps one answer open at a time.
- **Safety copy** follows `SECURITY_PRIVACY.md`. The error text shown matches `GovIdBlockedError`.

## 4. Fallbacks, Fixes & Edge Cases
1. **Client constant in a server page:** `/app` failed to prerender because it read a constant exported from a `"use client"` file. Links moved to `platform-links.ts`.
2. **Arial inside the script stack:** Next.js adds a metric-matched Arial after each font, which placed it ahead of later scripts. Disabled for native faces with `adjustFontFallback: false`.
3. **Mobile showcase:** the badge was a full screen below the picker. The picker is now compact and the badge sits directly under it.
4. **Overflow at 320px:** platform navigation spacing tightened.
5. **Reduced motion or no WebGL 2:** the still drawing shows. The badge swing, camera, FAQ easing and smooth scroll are disabled.
6. **Odia:** `lang="or"` is used in HTML, since `od` is Sarvam's code and not a valid language tag.

7. **Artwork:** drawn from code as a 3D scene and engraved line by line. No photographs or third-party images, so no credit is needed.

## 5. Downstream Usage Notes
- **Abhinav (#20):** section anchors are `#languages`, `#share`, `#safety` and `#faq`. The hero and top navigation overlap with #20, so agree who owns `Hero.tsx` before merging. The tokens and `font-brand` are available to your sections.
- **Mahak (#18, #22, #23):** wrap a page in `AppShell` for the shared header. Use `font-native` for any Indian script.
- **Pending routes:** `/app/organiser` (#16), `/participate/demo` (#17), `/agnipariksha` (#23) and `/agnipariksha/submit` (#18) show the themed 404 page until those issues land.

## 6. Verification & Proof
- `npm run lint`: 0 errors
- `npm run typecheck`: 0 errors
- `npm test`: 6 files, 48 tests passed (17 new)
- `npm run build`: succeeded
- Browser check (Chromium): no sideways scroll at 1920, 1440, 1024, 768, 390 and 320px. Safari and physical phones not tested.
