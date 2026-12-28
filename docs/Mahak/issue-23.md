# Issue #23: Agnipariksha scoreboard and Sarvam feedback report

- Issue: https://github.com/TheVicky1/PRAMAAN/issues/23
- Owner: Mahak
- Status: PR #50, after the issue 22 judge page (#53)

## 1. What Was Solved

- `/agnipariksha` is the public scoreboard: the four tests, the Gap Number, scores by language, names that went wrong and how we test.
- `GET /api/agnipariksha/stats` gives the same numbers as JSON.
- `GET /api/agnipariksha/report?format=md|json` downloads the feedback report: what we tried, what happened, what we expected, suggested fix.

## 2. Approach & How It Was Solved

| File | What it does |
| :--- | :--- |
| `src/lib/agnipariksha/stats.ts` | Reads all public numbers and examples. The page, the stats route and the report all use it, so they cannot disagree |
| `src/lib/agnipariksha/report.ts` | Turns the stats into the report |
| `src/components/agnipariksha/Scoreboard.tsx` | The page |
| `src/types/pramaan.ts` | `gapNumberPercent` can be `null`. New: `ownerJudged`, `byLanguage`, `expectedNative` on examples |

- Hear, Read and Write show the automatic check. Say also shows the owner's answer, as `ownerPassed` out of `ownerJudged`.
- The Gap Number uses the formula in `gap.ts` from issue 22.

## 3. Fallbacks & Edge Cases

- No rejected clip yet: "Not enough data yet", never 0%.
- No results yet: the page explains the four tests and hides the empty charts and the export.
- "Add your name" is always on the page and opens the submit form (#18).
- Database down: the page says so, and both routes answer 503 without error details.
- Examples need `consent_publish_name = true` and only cover own name, surname, hometown and college. Parents' names and addresses are never shown.
- A recording can hold more than the name. Transcripts that are much longer than the name, or have 4 digits in a row, are left out of the examples. They still count in the totals.
- Names are typed by volunteers, so the Markdown report escapes them.
- At most 50 examples are shown. Names with an accepted fix come first.

Known limit: a short transcript could still hold another person's name. Look through the examples before sharing the report.

## 4. Downstream Usage Notes

- Landing page (#20): show "Not enough data yet" when `gapNumberPercent` is `null`.
- Submit form (#18): `consent_publish_name` decides if a name can appear here.

## 5. Verification & Proof

- `npm run lint`, `npm run typecheck`, `npm run build`: pass. `npm test`: 349 passed, 8 of them new.
- Production build on a local Postgres 16 with made-up names. Marked private values (a parent, an address, a person with no consent, a phone number and a long recording) did not appear in the page, the stats or either report.
- Checked by screenshot at 1100 px and 390 px, and with no data.
- Not tested yet with real volunteer answers.
