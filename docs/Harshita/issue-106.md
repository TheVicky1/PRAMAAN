# Issue #106: Post studio

Part 4 of 5 of the UI and UX revamp.

## What was solved
People could not go back from the question to their story, there were no steps, and "New post" sat where people expect Back although it threw everything away.

## How
| Part | File |
|---|---|
| Steps, Back and the phone's back button | `Studio.tsx`, with `StepBar.tsx` and `use-back-steps.ts` |
| "New post" asks first | `NewPost.tsx` |
| "Share it" always in view, under the post on a laptop and at the bottom on a phone | `FinishStep.tsx`, `ActionBar.tsx` |
| Every step fits the screen | `WhenStep.tsx`, `TalkStep.tsx`, `QuestionStep.tsx`, `ChooseStep.tsx` |
| "Your badge isn't approved yet" and similar pages have the menu and Back | `StudioPage.tsx` |

## Edge cases
- **Going back** keeps the story, the answer, the four posts and every change made to them. "Keep what I said" and "Keep my posts" go forward again.
- **Back while something is being sent** stops it, and they stay on the same step.
- **Back while the posts are being written** lets them finish.
- **A new answer** stops posts from the old answer, so an old one can't replace a new one.
- **"I'm going"** posts have no steps, because they are ready at once. Back goes to the question before it.
- **"Not you?"** still clears the page at once.
- "Preview" closed itself in development mode. It shares its code with the new question, so both are fixed.

## Proof
- `tests/issue-106-studio-steps.test.ts`.
- In a real browser at 1440, 390 and 360 pixels: every step forward and back, slow replies, edits, reload and "New post".
