# PRAMAAN — Branch Ruleset, Issue & Documentation Workflow (`RULESET_ISSUE.md`)

> **Every contributor (`Vicky`, `Abhinav`, `Harshita`, `Mahak`) MUST follow this workflow for every issue and PR.**

---

## 1. Branch & Ruleset Rules (`PRAMAAN - Protect Main`)
- **`main` is strictly protected.** Direct pushes to `main` are blocked.
- Always branch off `main` using a clear prefix:
  - `feat/<short-name>` (new feature)
  - `fix/<short-name>` (bug fix)
  - `docs/<short-name>` (documentation)
  - `chore/<short-name>` (setup/config/deps)
- **Merge method:** Squash merge only (linear history required).
- **Reviews:** Minimum **1 approval** + all review conversations resolved before merging.
- **Required GitHub Actions Checks (must all be green):**
  1. `CI Gate` (YAML validation, conflict markers, `actionlint`, plus Node.js lint/typecheck/test/build)
  2. `Secret Scan (TruffleHog)` (never commit `.env` or API keys)
  3. `CodeQL (Actions)`
  4. `Conventional PR Title`
  5. `PR Size & Hygiene`

---

## 2. Pull Request Rules
- **PR Title MUST be a Conventional Commit**, e.g.:
  - `feat(voice): add Saaras v4 intake pipeline`
  - `fix(odia): use or-IN for realtime STT`
  - `docs(vicky): add issue-2 notes`
  - **Disallowed:** `WIP` or `wip` scopes.
- **PR Description:** Fill out `.github/PULL_REQUEST_TEMPLATE.md` including `Closes #<issue-number>`, proof (test output or screenshot), and checklist.
- **Keep PRs focused:** One issue per PR; avoid >1,000-line mega-PRs when possible.

---

## 3. Mandatory Per-Issue Documentation (`docs/<YourName>/issue-<N>.md`)
Before marking an issue complete or merging its PR, **you MUST create a markdown file** in your personal folder:
- `docs/Vicky/issue-<N>.md`
- `docs/Abhinav/issue-<N>.md`
- `docs/Harshita/issue-<N>.md`
- `docs/Mahak/issue-<N>.md`

*(Replace `<N>` with the GitHub Issue number, e.g., `docs/Vicky/issue-7.md`.)*

### Required Sections in `docs/<YourName>/issue-<N>.md`
```markdown
# Issue #<N>: <Issue Title>

- **Assignee:** <Your Name> (`@<github-handle>`)
- **PR:** #<pr-number>
- **Status:** Completed

## What Was Solved
Brief summary of the problem/feature implemented.

## Approach & How It Was Solved
- Architecture decisions, data flow, and key files created/modified.
- API endpoints or UI routes added.

## Fallbacks & Edge Cases Handled
- Any model/API fallbacks (e.g., Odia `or-IN` vs `od-IN`, low Prism confidence band, missing env vars).
- Issues encountered and how they were fixed.

## Verification & Proof
- Commands run (`npm run lint`, `npm run typecheck`, `npm run build`, tests) and results.
```

---

## 4. Non-Blocking Collaboration Rules
1. **Use shared types (`src/types/pramaan.ts`)** so frontend & backend can work in parallel with mocks until live APIs land.
2. **Never commit secrets.** Use `.env.local` locally (gitignored) and document any new variable in `.env.example`.
3. **Update `docs/archive/CHECKLIST.md`** when major milestones or languages are verified.
