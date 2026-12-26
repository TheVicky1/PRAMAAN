# PRAMAAN — Deployment Runbook (Render)

> **Hosting:** Render Web Service (Next.js)  
> **Database:** Render PostgreSQL

---

## 1. Environment Variables
Configure these in `.env.local` locally and in the **Render Dashboard** for production (never commit secrets):

| Variable | Required | Purpose |
| :--- | :--- | :--- |
| `DATABASE_URL` | Yes | Render PostgreSQL connection string |
| `SARVAM_API_KEY` | Yes | Sarvam AI API subscription key |
| `AUTH_SECRET` | Yes | Session signing secret for organiser auth |
| `NEXT_PUBLIC_APP_URL` | Yes | Canonical public URL (used in QR verification links) |

---

## 2. Render Blueprint (`render.yaml`)
- **Web Service:** Node.js environment
  - Build command: `npm ci && npm run build`
  - Start command: `npm run start`
  - Health check path: `/api/health`
- **PostgreSQL:** Managed Render Postgres instance linked via `DATABASE_URL`.
- **Database Migrations:** Run `npm run db:migrate` (executes `src/lib/db/schema.sql` inside a transaction). For local non-SSL Postgres, set `PGSSLMODE=disable` if needed.

---

## 3. Pre-Submission Verification (Dec 29 Freeze — 6:00 PM IST)
1. `GET /api/health` returns `200 OK` with DB connected.
2. Organiser can sign in, create an event, and share `/participate/[eventId]`.
3. Participant flow works on a mobile browser **without login** (voice + document).
4. Scanning QR on a phone opens `/verify/[cardId]`, shows `VALID`, and plays the name aloud.
5. Agnipariksha scoreboard (`/agnipariksha`) loads publicly with consented examples only.
6. All 10 languages checked off in `README.md`.
