# Issue #20: Wrapper / Marketing Landing Page (/)

- **Assignee:** Abhinav (`@OfficialAbhinavSingh`)
- **PRs:** #39 (first version, replaced), then the PR that added this version of the log
- **Status:** Completed with the design from #45

## What Was Solved
We are using the campus design from #45 for the whole landing page. `/` now shows only that design: the campus hero with its three steps, the language showcase, the share post, the safety section, the FAQ and the footer.

The first version from #39 (3D badge hero, story, product switches, Agnipariksha teaser) is removed. When both PRs were merged, the page had the hero from one and the lower half from the other, in two different styles.

## Approach & How It Was Solved
- `src/app/page.tsx` is back to the version in #45. It mounts `Hero`, `LanguageShowcase`, `SharePost`, `SafetySection` and `FaqFooter`.
- The components and styles that only #39 used are deleted, along with their test and screenshots.
- `@react-three/fiber`, `@react-three/drei` and `@react-three/rapier` are removed. `three` stays because the campus uses it.
- How the sections from #45 work is written up in `docs/Harshita/issue-15.md`.

A second PR then added:
- `SarvamSection.tsx` and `sarvam-tools.ts`: the 11 Sarvam products. Pick one to take it away, and the sample badge shows what is lost. Wording is in `sarvam-tools.ts`. Voice Agents is marked as still being built, because #19 is open.
- A "Sarvam" link in the navigation.
- An "Issued by" line on every sample badge and on the share picture.
- Safety wording that says Sarvam may keep a copy of the letter for up to 8 days, and that a note is saved for the organiser when something does not match.
- `LOST_CHECKS` in `sarvam-tools.ts`: which ticks go away with each tool. Without Sarvam 105B there is no badge, so all three go.
- `widest` in `campus/engine.ts`: on windows wider than 3:2 the first camera shot shows more to the sides, so the campus no longer covers the hero text.

## Fallbacks & Edge Cases Handled
- Without WebGL 2, or with reduced motion on, the hero and footer show a still drawing.
- The placeholder for the team story is gone with the old story section, so no unfinished text is on the page.

## Asked for in #20 but not on this page
- The problem and personal story section.
- The six-step walkthrough. The hero has three steps instead.
- The Agnipariksha teaser. The hero and footer link to the scoreboard.

The old code is in the history of #39 (`d8e6986`) if any of it is needed again.

## Still open
- At 1366x650 the last line of the language section is cut by about 10px. It was like that before.
- The page says a post opens in LinkedIn, WhatsApp or X with the picture ready. Check this when #21 is built.
- `/app/organiser`, `/participate/demo`, `/agnipariksha` and `/agnipariksha/submit` show the 404 page until their issues land.

## Verification & Proof
```
npm run lint       no findings
npm run typecheck  no errors
npm test           Test Files 19 passed (19), Tests 327 passed (327)
npm run build      ○ /  9.64 kB  121 kB
```
The hero was checked in Chrome at 1366x650, 1440x900, 1536x730, 1920x940, 1920x1000 and 2560x1250, and the other sections at 1366x650, 1440x900 and 390x844: no sideways scroll, no errors while scrolling, both 3D scenes load. Screenshots are in `docs/Abhinav/screenshots/issue-20/`. Safari and real phones were not tested.
