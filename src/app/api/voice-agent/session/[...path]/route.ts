import { NextResponse } from "next/server";
import { createCallLink, voiceAgentConfig } from "@/lib/helpdesk/session";
import { loadHelpdeskStatus } from "@/lib/helpdesk/status";
import { checkRateLimit, clientIp } from "@/lib/intake/guards";
import { isValidUuid } from "@/lib/safety/gov-id-guard";

export const dynamic = "force-dynamic";

const TEN_MINUTES = 10 * 60_000;
const HOUR = 60 * 60_000;

function fail(status: number, error: string, retryAfter?: number): NextResponse {
  return NextResponse.json(
    { error },
    { status, headers: retryAfter ? { "Retry-After": String(retryAfter) } : undefined }
  );
}

/**
 * The Sarvam web SDK adds its own path (orgs/.../url) to this address. We
 * ignore that path and always use our own agent, so this route cannot be used
 * to start any other agent. Calls cost money per minute, so each one needs a
 * real card and passes three limits.
 */
export async function GET(request: Request): Promise<NextResponse> {
  const config = voiceAgentConfig();
  if (!config) return fail(503, "The voice help desk is not set up.");

  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin") return fail(403, "Not allowed from another site.");

  const cardId = request.headers.get("x-card-id") ?? "";
  if (!isValidUuid(cardId)) return fail(400, "Invalid card ID");

  const byIp = checkRateLimit(`helpdesk-call-ip:${clientIp(request)}`, 10, TEN_MINUTES);
  if (!byIp.ok) return fail(429, "Too many calls. Please try again later.", byIp.retryAfterSeconds);

  if (!(await loadHelpdeskStatus(cardId))) return fail(404, "Card not found");

  const byCard = checkRateLimit(`helpdesk-call-card:${cardId.toLowerCase()}`, 5, HOUR);
  if (!byCard.ok) return fail(429, "Too many calls. Please try again later.", byCard.retryAfterSeconds);
  const everyone = checkRateLimit("helpdesk-call-all", 40, HOUR);
  if (!everyone.ok) return fail(429, "The help desk is busy. Please try again later.", everyone.retryAfterSeconds);

  try {
    return NextResponse.json(await createCallLink(config), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error("[helpdesk] call link failed:", error instanceof Error ? error.message : "unknown");
    return fail(502, "The voice help desk is not available right now.");
  }
}
