# PRAMAAN

> Project repository for **PRAMAAN**.

## Getting Started

1. Clone the repository:
   ```bash
   git clone https://github.com/TheVicky1/PRAMAAN.git
   cd PRAMAAN
   ```

2. Create a feature branch from `main`:
   ```bash
   git checkout -b feat/your-feature
   ```

3. Make your changes, test locally, and open a Pull Request against `main`.

## Contributing & Workflow

- **Branch protection:** `main` is protected. Direct pushes to `main` are blocked; all changes go through Pull Requests.
- **PR titles:** Must follow [Conventional Commits](https://www.conventionalcommits.org/) (e.g. `feat: add auth flow`, `fix: handle empty input`, `docs: update README`). `WIP` scopes are disallowed.
- **CI/CD:** Pull Requests automatically run:
  - `CI Gate` (YAML validation, conflict marker check, `actionlint`, plus auto-detected Node.js / Python lint, typecheck, tests, and build)
  - `Secret Scan (TruffleHog)` & `CodeQL (Actions)`
  - `Conventional PR Title` & `PR Size & Hygiene`
- **Merge strategy:** Squash merge with at least 1 approval and all review conversations resolved.
