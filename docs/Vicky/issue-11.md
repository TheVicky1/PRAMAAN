# Issue #11: Cowork MCP Server Connector (`/api/mcp`) & Production Render Deployment

- **Issue:** [#11](https://github.com/TheVicky1/PRAMAAN/issues/11)
- **PR:** [#33](https://github.com/TheVicky1/PRAMAAN/pull/33) (forensic hardening in [#35](https://github.com/TheVicky1/PRAMAAN/pull/35))
- **Assignee:** Vicky Patel (`@TheVicky1`)
- **Labels:** `priority:P1`, `area:infra`, `area:backend`, `owner:Vicky`
- **Status:** Completed & Merged (`main`)

---

## 1. Objective & Context
Exposes a standards-compliant **Model Context Protocol (MCP)** HTTP JSON-RPC 2.0 server at `/api/mcp` so **Sarvam Cowork** (Product #11) can manage participant cards conversationally (*"show pending cards"*, *"approve card X"*, *"get event stats"*), alongside production Render deployment readiness (`MCP_API_KEY`, `render.yaml`, `.env.example`, and `npm run verify:prod`).

---

## 2. Files Created & Modified

| File | Purpose |
| :--- | :--- |
| `src/lib/mcp/server.ts` | MCP tool definitions (`MCP_TOOLS`), Zod input validation, ownership checks, and `executeMcpTool()` |
| `src/app/api/mcp/route.ts` | `GET /api/mcp` (discovery metadata) & `POST /api/mcp` (JSON-RPC 2.0 `initialize`, `tools/list`, `tools/call`) |
| `scripts/verify-prod.ts` | Production verification CLI (`npm run verify:prod`) checking `/api/health` and `/api/mcp` |
| `package.json` | Added `"verify:prod"` script |
| `render.yaml` & `.env.example` | Added `MCP_API_KEY` (auto-generated on Render) |
| `docs/archive/CHECKLIST.md` & `DEPLOYMENT.md` | Synced Cowork MCP milestone and `MCP_API_KEY` documentation |
| `tests/issue-11-mcp.test.ts` | 5 unit tests covering discovery, auth rejection, `initialize`, `tools/list`, and all 4 `tools/call` tools |

---

## 3. MCP Tools & Security Model

| Tool Name | Arguments | Authorization | Action |
| :--- | :--- | :--- | :--- |
| `list_pending_cards` | `{ eventId?, status? }` | Organiser session or `MCP_API_KEY` + `x-organiser-id` | Lists up to 50 pending/flagged cards owned by organiser |
| `approve_card` | `{ cardId }` | Organiser ownership verified in SQL | Sets `status = 'valid'`, `approved_by`, `approved_at` |
| `revoke_card` | `{ cardId }` | Organiser ownership verified in SQL | Sets `status = 'revoked'` |
| `get_event_stats` | `{ eventId }` | Organiser ownership verified in SQL | Returns counts for `pending`, `flagged`, `valid`, `expired`, `revoked` |

- **Timing-Safe API Key Verification:** `verifyMcpApiKey()` compares `Bearer` / `x-mcp-key` against `MCP_API_KEY` using `crypto.timingSafeEqual()`.
- **JSON-RPC 2.0 Compliance:** Returns standard error codes (`-32700` Parse Error, `-32600` Invalid Request, `-32601` Method Not Found, `-32602` Invalid Params, `-32001` Unauthorized).

---

## 4. Fallbacks & Edge Cases Handled
- **Dual Auth Support:** Supports both browser organiser sessions (`pramaan_session`) and machine-to-machine Cowork requests (`MCP_API_KEY` + `x-organiser-id` UUID header).
- **UUID & Ownership Guards:** Every `eventId` and `cardId` is validated via `isValidUuid()` and scoped to `events.organiser_id` before any read or write.
- **Null/Array JSON & Bearer Hardening (PR #35):** `POST /api/mcp` rejects valid JSON `null` or array payloads with `-32600` (`400`) and matches `Authorization: Bearer` case-insensitively.

---

## 5. Verification & Proof
- `npm run lint` — passed (0 errors)
- `npm run typecheck` — passed (0 errors)
- `npm test` — 5 test files, 31 tests passed (`tests/issue-11-mcp.test.ts`: 5/5 passed)
- `npm run build` — production Next.js build succeeded cleanly
