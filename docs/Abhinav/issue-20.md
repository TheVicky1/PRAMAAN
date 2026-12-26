# Issue #20: Wrapper / Marketing Landing Page (/)

- **Assignee:** Abhinav (`@OfficialAbhinavSingh`)
- **PR:** #TBD
- **Status:** Completed, except the two items under "Still open"

## What Was Solved
The landing page at `/`: navbar, hero, the problem and story section, a six-step walkthrough, the Sarvam product section with the Removal Test, and the Agnipariksha teaser. The page has slots for the sections from #15 (language showcase, safety, FAQ and footer).

## Approach & How It Was Solved
Everything lives in `src/components/marketing/` and is assembled in `src/app/page.tsx`. That page file is the only place sections are put together; #15 adds components and they are imported into the marked slots.

| File | What it does |
| :--- | :--- |
| `content.ts` | All copy and sample data: ten sample holders (one per language), the six steps, the eleven products, the CTA routes. Fix wording or a spelling here. |
| `fonts.ts` | Loads the Anek family with `next/font`. One family covers Latin and all ten scripts, so names match in weight across languages. Only Latin is preloaded; a script's file loads when it is first shown. |
| `badge-painter.ts` | Draws the badge front and back on a 2D canvas. The browser shapes Indic text correctly on a canvas, which WebGL text does not, so the 3D badge uses this canvas as its texture. |
| `BadgeScene.tsx` | The 3D badge on a lanyard (`three`, `@react-three/fiber`, `@react-three/rapier`). Rope physics, draggable with a mouse. |
| `FlatBadge.tsx` | The same badge as a plain canvas. |
| `BadgeStage.tsx` | Shows `FlatBadge` first, loads the 3D scene on the client, and hides the flat one when the first 3D frame is drawn. |
| `HeroWalkthrough.tsx` | Hero plus the six steps. The badge is pinned; an `IntersectionObserver` on the copy sets which step the badge shows. In the hero the badge changes holder and script every 2.8 s. |
| `StorySection.tsx` | The problem, told with one name. Takes an optional `story` prop for the team's own lines. |
| `EngineSection.tsx` | Eleven switches, six core and five add-on. Switching one off changes the sample card and lists what was lost. "Switch everything off" is the Removal Test. |
| `AgniTeaser.tsx` | The four tests. Takes `AgniparikshaStatsResponse` as a prop and shows real numbers when given them. |
| `marketing.css` | All styles, scoped under `.pm`, so the dark global theme of the app pages is untouched. |

What the badge shows at each step: 1 empty template, 2 live waveform, 3 name in both scripts with a speaker mark, 4 organiser stamp, 5 QR, 6 the badge turns over to the share image, which has no QR and no id number.

Routes used by the CTAs: `/app/organiser` (Enter PRAMAAN), `/participate/demo`, `/agnipariksha`.

New dependencies: `three`, `@react-three/fiber`, `@react-three/drei`, `@react-three/rapier`, `@types/three`. They are loaded only on `/` and only in the browser. First-load JS for `/` is 114 kB; the 3D chunk loads after.

Design references looked at: recent.design "Graphic Ticket Rolls" and "Woven Micrographics", and landdding "Jamie de Rooij" (a name as the whole hero).

## Fallbacks & Edge Cases Handled
- No layout shift: the stage has a fixed size, and the flat badge sits in it until the 3D one has drawn.
- WebGL off, or `prefers-reduced-motion` on: the 3D scene is never loaded. The flat badge stays, still changes with the steps, and the holder does not auto-rotate.
- Touch: dragging the badge is mouse and pen only, so the page scrolls normally on phones. A tap gives the badge a nudge.
- The QR on the sample badge is a picture, not a scannable code. Real cards get theirs from the card renderer in #21.
- Agnipariksha teaser shows "Trial in progress" when it has no stats. It never shows invented numbers.
- Copy says "we do not keep the file" for documents, not "zero retention", because Sarvam holds Document AI job data for 8 days on their side.

## Still open
- The team's own story. `StorySection` shows a dashed, clearly marked placeholder until `story` is passed in `page.tsx`.
- Native spellings of the ten sample names in `content.ts` were written by me and need a check by a native reader of each language.
- `/app/organiser`, `/participate/demo` and `/agnipariksha` do not exist yet, so the CTAs lead to a 404 until #16, #17 and #23 land. `/participate/demo` also needs the demo event described in the #20 comments.
- `AgniTeaser` is not yet given stats; no stats route exists (#23).

## Verification & Proof
```
npm run lint       eslint . (no findings)
npm run typecheck  tsc --noEmit (no errors)
npm test           Test Files 6 passed (6), Tests 37 passed (37)
npm run build      ○ /  11 kB  114 kB, prerendered as static content
```
`tests/issue-20-landing-content.test.ts` checks the content: 11 products split 6 and 5, a removal line for each, one sample holder per supported language, native names not in Latin script, six steps, CTA routes.

Screenshots from the dev server (Chrome, 1440x900 and 390x844) are in `docs/Abhinav/screenshots/issue-20/`. Not covered by automated tests: the 3D scene, drag physics and the scroll-linked steps, which were checked by hand in the browser.
