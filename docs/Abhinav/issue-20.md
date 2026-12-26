# Issue #20: Wrapper / Marketing Landing Page (/)

- **Assignee:** Abhinav (`@OfficialAbhinavSingh`)
- **PR:** #39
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
| `FlatBadge.tsx` | The same badge as a plain canvas. Its text alternative changes with the step (empty template, listening, name in both scripts, approved, QR added, share image). |
| `BadgeStage.tsx` | Shows `FlatBadge` first, loads the 3D scene on the client, and hides the flat one when the first 3D frame is drawn. Pauses the scene when the stage is off screen. |
| `SceneBoundary.tsx` | Error boundary around the 3D scene. Renders nothing if the scene throws. |
| `HeroWalkthrough.tsx` | Hero plus the six steps. The badge is pinned; an `IntersectionObserver` on the copy sets which step the badge shows. In the hero the badge changes holder and script every 2.8 s, for two passes through the ten holders. |
| `StorySection.tsx` | The problem, told with one name. Takes an optional `story` prop for the team's own lines. |
| `EngineSection.tsx` | Eleven switches, six core and five add-on. Switching off one of the six core products changes the sample card. Switching off an add-on does not change the card; it adds a line to the list of what was lost. "Switch everything off" is the Removal Test. |
| `AgniTeaser.tsx` | The four tests. Takes `AgniparikshaStatsResponse` as a prop and shows real numbers when given them. Without stats the copy is in the present tense ("we are testing"); with stats it is in the past tense. |
| `marketing.css` | All styles, scoped under `.pm`, so the dark global theme of the app pages is untouched. |

What the badge shows at each step: 1 empty template, 2 live waveform, 3 name in both scripts with a speaker mark, 4 an "Approved" tag from the organiser (a plain outlined rectangle, so it does not look like an official seal), 5 QR, 6 the badge turns over to the share image, which has no QR and no id number but still carries the issuer line.

Routes used by the CTAs: `/app/organiser` (Enter PRAMAAN), `/participate/demo`, `/agnipariksha`.

New dependencies: `three`, `@react-three/fiber`, `@react-three/drei`, `@react-three/rapier`, `@types/three`. They are loaded only on `/` and only in the browser. First-load JS for `/` is 115 kB; the 3D chunk loads after.

Design references looked at: recent.design "Graphic Ticket Rolls" and "Woven Micrographics", and landdding "Jamie de Rooij" (a name as the whole hero).

## Fallbacks & Edge Cases Handled
- No layout shift: the stage has a fixed size, and the flat badge sits in it until the 3D one has drawn.
- WebGL off, or `prefers-reduced-motion` on: the 3D scene is never loaded. The flat badge stays, still changes with the steps, and the holder does not auto-rotate.
- Touch: dragging the badge is mouse and pen only, so the page scrolls normally on phones. A tap gives the badge a nudge.
- The QR on the sample badge is a picture, not a scannable code. Real cards get theirs from the card renderer in #21.
- If the 3D scene fails (its chunk does not load, WebGL cannot start, or the physics wasm throws), an error boundary removes it and the flat badge stays. The rest of the page is not affected.
- The 3D scene stops simulating and drawing when the stage is scrolled out of view, and starts again when it comes back.
- A drag also ends when the browser cancels the pointer or the capture is lost, so the badge cannot get stuck to the cursor.
- The holder rotation in the hero waits while the pointer is on the badge or keyboard focus is inside the hero, and stops after two passes through the ten holders.
- In the flat fallback, step 6 draws the share image, the same as the back of the 3D badge.
- Inactive walkthrough steps are dimmed to 0.72, not hidden: body text is 5.75:1 and headings 6.04:1 on the page background. The focus ring is ink on light sections (13.99:1) and marigold inside the story section (7.76:1). The grey header of the all-off card is `#6b7080` (4.94:1 with white text).
- Removal Test card: with Saaras off and Document AI on, the raw text reads as text from a letter, not a spoken transcript. With both off it says nothing was captured.
- The nav has no "Safety" link for now. The safety section comes with #15, and a link to an empty anchor would be a dead link. The slot comment in `page.tsx` says to add the link back with the section.
- Agnipariksha teaser shows "Trial in progress" when it has no stats. It never shows invented numbers.
- The Gap Number line follows the PRD definition: the share of owner-rejected "Say" outputs that the automatic check had passed.
- Copy says "we do not keep the file" for documents, not "zero retention", because Sarvam holds Document AI job data for 8 days on their side.

## Not done from DESIGN.md
- No eyebrow badge above the hero heading.
- No "Old way vs PRAMAAN way" comparison. The story section covers the problem instead.
- No "10 Languages" nav anchor until the language showcase from #15 is on the page.

## Still open
- The team's own story. `StorySection` shows a dashed, clearly marked placeholder until `story` is passed in `page.tsx`.
- Native spellings of the ten sample names in `content.ts` were written by me and need a check by a native reader of each language.
- `/app/organiser`, `/participate/demo` and `/agnipariksha` do not exist yet, so the CTAs lead to a 404 until #16, #17 and #23 land. `/participate/demo` also needs the demo event described in the #20 comments.
- `AgniTeaser` is not yet given stats; no stats route exists (#23).
- The teaser is ready for the stats format agreed on #23. A `gapNumberPercent` of null (nobody has rejected a name yet) shows "Not enough data yet", not "null%" or 0%. The per-test line counts against `ownerJudged` when the route sends it and falls back to `total`. `ownerJudged` and the nullable gap number are not in `src/types/pramaan.ts` yet; the teaser reads them defensively until #23 adds them.
- `desktop-engine-all-off.jpeg` is from before the review fixes. The all-off card header is darker now and the card reads "Nothing captured. Name typed by hand." It still needs retaking.

## Verification & Proof
```
npm run lint       eslint . (no findings)
npm run typecheck  tsc --noEmit (no errors)
npm test           Test Files 6 passed (6), Tests 43 passed (43)
npm run build      ○ /  11.7 kB  115 kB, prerendered as static content
```
`tests/issue-20-landing-content.test.ts` checks the content: 11 products split 6 and 5, a removal line for each, one sample holder per supported language, native names not in Latin script, six steps, CTA routes, the raw text for each Saaras and Document AI combination, the badge description at each step, and that the error boundary renders nothing after a failure.

Screenshots from the dev server (Chrome, 1440x900 and 390x844) are in `docs/Abhinav/screenshots/issue-20/`. Not covered by automated tests: the 3D scene, drag physics and the scroll-linked steps, which were checked by hand in the browser. After the review fixes the page was opened again in Chrome: the approval tag, the issuer line on the share image, the dimmed steps and the mobile layout were checked by eye, and the step 2 (mobile), step 4 and step 6 screenshots were retaken. The focus ring rule, the all-off card colour and text, and the nav links were checked from the page's computed styles, not by eye.
