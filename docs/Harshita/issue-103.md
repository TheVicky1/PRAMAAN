# Issue #103: Full-screen layout, Back button and phone menu

Part 1 of 5 of the UI and UX revamp.

## What was solved
Pages sat in a narrow column with empty space around them, there was no way back, and the phone menu took two rows at the top.

## How
| Part | File |
|---|---|
| Full-width pages that also grow on big monitors | `AppShell.tsx`, `page-width.ts`, `.app-screen` in `globals.css` |
| Back at the top left, naming the page it goes to | `BackBar.tsx`, `back.ts` |
| Phone menu at the bottom | `TabBar.tsx`, shown by `SiteHeader.tsx` |
| Start page that fits one laptop screen | `src/app/app/page.tsx` |
| Sign in, "page not found" and error pages that fill the screen | `AuthForm.tsx`, `FullMessage.tsx` |

Back goes one level up, not to the last page visited, because that could be another website.

## Edge cases
- **Private judging links** still show no menu and no Back, because they lead to nothing else.
- **While a badge is being made** there is no menu. Back for those steps comes with #104.
- **Printing** leaves out the header, Back and the menu.
- **Phones with a home bar:** the menu leaves room for it.

## Proof
- `tests/issue-103-app-frame.test.ts` checks where Back goes from every kind of page.
- Start page, sign in and "page not found" fit 1440 × 900 without scrolling.
- Lint, types, tests and production build pass.
