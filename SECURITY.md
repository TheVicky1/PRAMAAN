# Security Policy

## Supported Versions

| Version / Branch | Supported |
| :--- | :--- |
| `main` | Yes |
| Feature branches | Best-effort via PR checks |

## Reporting a Vulnerability

Please **do not** open a public GitHub issue for security vulnerabilities, leaked credentials, or bypasses of anti-impersonation / privacy controls.

Instead, report security issues privately to the maintainers:
- **Primary Contact:** Vicky Patel (`@TheVicky1`) — `vickybiz55808@gmail.com`
- **Include:** Affected route or file, reproduction steps, and potential impact.

We aim to acknowledge reports within **24 hours** and ship a verified fix as quickly as possible.

## Built-In Security & Privacy Controls

PRAMAAN enforces the following controls by default (detailed in [docs/archive/SECURITY_PRIVACY.md](docs/archive/SECURITY_PRIVACY.md)):
1. **Anti-Impersonation Guard (`src/lib/safety/gov-id-guard.ts`):** Blocks government ID lookalike prompts (Aadhaar, PAN, Passport, Voter ID, Driving Licence, Ration Card).
2. **Organiser Auth (`src/lib/auth/session.ts`):** `scryptSync` + `timingSafeEqual` password verification and HMAC-SHA256 `HttpOnly` session cookies.
3. **Zero Document Retention:** Uploaded source documents are deleted immediately after `Document AI` extraction.
4. **Server-Authoritative QR Verification (`/api/verify/[cardId]`):** QR codes encode only a random UUID; no PII is stored in QR payloads.
5. **Automated CI Scanning:** Every PR and push to `main` runs `Secret Scan (TruffleHog)` and `CodeQL (Actions)`.
