# Issue #104: Getting a badge, step by step

Part 2 of 5 of the UI and UX revamp.

## What was solved
People could not go back a step, could not see how many steps were left, and on a phone "Looks good" was at the very bottom.

## How
| Part | File |
|---|---|
| Steps at the top: Language, Speak, Check, Sent | `StepBar.tsx` |
| Back on every step | `BackBar.tsx`, `ParticipantFlow.tsx` |
| The phone's own back button goes one step back | `use-back-steps.ts` |
| Main button that stays in view on a phone | `ActionBar.tsx` |
| Steps that fill the screen | `LanguageStep.tsx`, `SpeakStep.tsx`, `CheckStep.tsx` |
| Next thing to do first, help desk last | `SentStep.tsx` |
| Public event page in the same layout | `src/app/event/[eventId]/page.tsx` |

## Edge cases
- **Going back from Check** keeps the badge. "Keep the badge I have" goes forward again.
- **Going back while something is being sent to Sarvam** cancels it.
- **After sending,** back leaves the page. It can never send the same badge twice.
- **A link that already has a language** skips the Language step.
- **The browser's forward button** does nothing, because a step is only done by doing it.

## Proof
- `tests/issue-104-badge-steps.test.ts`.
- In a real browser: every step forward and back, with the page's Back and with the browser's.
- The main button of every step is in view at 1440 × 900 and 390 × 844.
