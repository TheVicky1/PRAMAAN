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
- No file from #45 is changed. How those sections work is written up in `docs/Harshita/issue-15.md`.

## Fallbacks & Edge Cases Handled
- Without WebGL 2, or with reduced motion on, the hero and footer show a still drawing.
- The placeholder for the team story is gone with the old story section, so no unfinished text is on the page.

## Asked for in #20 but not on this page
- The problem and personal story section.
- The six-step walkthrough. The hero has three steps instead.
- The grid of 11 Sarvam products with the Removal Test.
- The Agnipariksha teaser. The hero and footer link to the scoreboard.

The old code is in the history of #39 (`d8e6986`) if any of it is needed again.

## Still open
- At 1920x940 the classroom roof covers the last line of the hero text. Reported on #45.
- The sample badge and the share picture have no "Issued by" line.
- "An uploaded letter is deleted as soon as its details are read" is true for our server only. Sarvam keeps Document AI job data for 8 days.
- `/app/organiser`, `/participate/demo`, `/agnipariksha` and `/agnipariksha/submit` show the 404 page until their issues land.

## Verification & Proof
```
npm run lint       no findings
npm run typecheck  no errors
npm test           Test Files 18 passed (18), Tests 320 passed (320)
npm run build      ○ /  7.48 kB  119 kB
```
Checked in Chrome at 1440x900 and 390x844: no sideways scroll, no errors while scrolling, both 3D scenes load. Screenshots are in `docs/Abhinav/screenshots/issue-20/`. Safari and real phones were not tested.
