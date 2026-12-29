# PRAMAAN — Branch Ruleset, Issue & Documentation Workflow (`RULESET_ISSUE.md`)

> **Mandatory Operating Manual for all 4 contributors (`Vicky`, `Abhinav`, `Harshita`, `Mahak`).**  
> Following this workflow guarantees zero merge conflicts, green CI on every PR, and complete documentation for hackathon judges.

---

## 1. Branch Protection Ruleset (`PRAMAAN - Protect Main`)
- **`main` is strictly protected.** Direct pushes to `main` are blocked.
- **Target branch:** `Default branch` (`main`) only—feature branches can be pushed freely.
- **Always branch off up-to-date `main`:**
  ```bash
  git checkout main && git pull origin main
  git checkout -b feat/<short-issue-description>
  ```
- **Branch naming prefixes:**
  - `feat/<name>` — new feature
  - `fix/<name>` — bug fix or forensic hardening
  - `docs/<name>` — documentation updates
  - `chore/<name>` — dependencies, config, or tooling
- **Merge strategy:** **Squash merge only** (linear history required; delete branch after merge).
- **Peer review:** Minimum **1 approving review** + all review conversations resolved before merging.

---

## 2. Required GitHub Actions Status Checks (All 5 Must Pass)
Every Pull Request targeting `main` automatically runs:
1. **`CI Gate`** — Aggregates `Repo & Workflow Hygiene` (YAML validation, conflict marker check, `actionlint`), `Detect Project Stack`, and `Node.js CI` (`npm ci`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`).
2. **`Secret Scan (TruffleHog)`** — Scans full commit diff for leaked API keys or credentials. Never commit `.env` or `.env.local`.
3. **`CodeQL (Actions)`** — Static security analysis on GitHub Actions workflows.
4. **`Conventional PR Title`** — Enforces Conventional Commit PR titles (`feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`, `revert`). Disallows `WIP` / `wip` scopes.
5. **`PR Size & Hygiene`** — Warns on PRs >1,000 lines and blocks unresolved merge conflict markers (`<<<<<<<`, `=======`, `>>>>>>>`).

---

## 3. Local Pre-Flight Quality Gates
Always run these four commands locally before pushing a branch:
```bash
npm run lint       # ESLint (zero errors)
npm run typecheck  # TypeScript strict mode (tsc --noEmit)
npm test           # Vitest unit & integration suites (57 test files)
npm run build      # Full Next.js production build & route type validation
```
> **Important:** Never run `npm run build` while `npm run dev` is running in the same workspace—both write to `.next/` and will corrupt the dev server's webpack chunk manifest.

---

## 4. Pull Request Standards
- **Title format:** `<type>(<scope>): <imperative summary>` (e.g., `feat(voice): add Saaras v4 intake pipeline`).
- **Template:** Fill out `.github/PULL_REQUEST_TEMPLATE.md`, include `Closes #<issue-number>` so the issue auto-closes on merge, and paste local test/build proof.
- **One issue per PR:** Keep PRs focused and reviewable.

---

## 5. Mandatory Per-Issue Documentation (`docs/<YourName>/issue-<N>.md`)
Before closing an issue or merging its PR, **create a detailed markdown log** in your personal folder:
- `docs/Vicky/issue-<N>.md`
- `docs/Abhinav/issue-<N>.md`
- `docs/Harshita/issue-<N>.md`
- `docs/Mahak/issue-<N>.md`

### Required Structure
1. **Header Metadata:** Issue link, PR link, Assignee, Labels, Status.
2. **Objective & Context:** Why the task matters for PRAMAAN / Agnipariksha.
3. **Files Created & Modified:** Table of exact file paths and responsibilities.
4. **Architecture & Implementation Details:** API routes, DB queries, Sarvam models/endpoints, security boundaries.
5. **Fallbacks, Forensic Fixes & Edge Cases:** Every failure mode handled and any bugs caught during testing/review.
6. **Downstream Usage Notes:** How teammates' issues consume your exports or endpoints.
7. **Verification & Proof:** Exact `lint`, `typecheck`, `test`, `build`, and CI workflow results.

---

## 6. Non-Blocking Collaboration Rules
1. **Use shared contracts (`src/types/pramaan.ts`)** so frontend and backend develop in parallel without waiting.
2. **Respect folder ownership:** Avoid editing another teammate's active component/route directory without coordinating.
3. **Never commit secrets:** Document new env vars in `.env.example` and `docs/archive/DEPLOYMENT.md`.
4. **Keep `docs/archive/CHECKLIST.md` current:** Check off items as PRs merge to `main`.

---

## 7. GitHub Actions Workflows Inventory (`.github/workflows/`)
- `ci.yml`: Runs `Repo & Workflow Hygiene` (YAML + `actionlint`), `Detect Project Stack`, `Node.js CI` (`lint`, `typecheck`, `test`, `build`), and `CI Gate`.
- `security.yml`: Runs `Secret Scan (TruffleHog)` across commit diffs and `CodeQL (Actions)` workflow analysis.
- `pr-checks.yml`: Enforces `Conventional PR Title` and `PR Size & Hygiene` (blocks merge conflict markers).
