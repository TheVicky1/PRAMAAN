# Issue #107: My badges, badge check, Agnipariksha and Naam Yatra

Part 5 of 5 of the UI and UX revamp.

## What was solved
These pages used half of the screen, and their main button was often below it. Adding names to Agnipariksha and Naam Yatra had no step back in the browser.

## How
| Part | File |
|---|---|
| "Make your post" always in view on a phone, other badges as a grid | `MyBadges.tsx`, `YourPost.tsx` |
| Answer and name on the left, details on the right | `VerifyResult.tsx`, `verify/[cardId]/page.tsx` |
| Scores and the four tests side by side | `Scoreboard.tsx` |
| Back and progress on every name, "Next" always in view | `SubmitFlow.tsx`, `ItemStep.tsx`, `ReviewStep.tsx`, `ConsentStep.tsx` |
| Name on the left, answers on the right | `JudgeFlow.tsx` |
| The map fills the free half, and Back returns to choosing a name | `Yatra.tsx`, `RouteMap.tsx` |

## Edge cases
- **A name opened from "Check your answers"** goes back to that check, not to the name before it.
- **After sending,** the back button can't return to the answers and send them twice.
- **Back while names are being sent** does nothing, so the private link is not lost.
- **Private judging links** still show no menu and no name of whoever used the phone before.
- **On a phone** the check page still starts with the answer and the name.

## Proof
- `tests/issue-107-last-pages.test.ts`.
- In a real browser at 1440, 390 and 360 pixels: every page above, forward and back.
