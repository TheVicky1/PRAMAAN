import { NextResponse } from "next/server";
import { voiceAgentConfig } from "@/lib/helpdesk/session";
import { loadHelpdeskStatus } from "@/lib/helpdesk/status";
import { checkRateLimit, clientIp } from "@/lib/intake/guards";
import { isValidUuid } from "@/lib/safety/gov-id-guard";

export const dynamic = "force-dynamic";

/** GET /api/voice-agent/status?cardId=... Read-only answers for the help desk. */
export async function GET(request: Request): Promise<NextResponse> {
  const cardId = new URL(request.url).searchParams.get("cardId") ?? "";
  if (!isValidUuid(cardId)) {
    return NextResponse.json({ error: "Invalid card ID" }, { status: 400 });
  }
  // A whole event can share one address, so this limit is loose.
  const limit = checkRateLimit(`helpdesk-status:${clientIp(request)}`, 120, 60_000);
  if (!limit.ok) {
    return NextResponse.json(
      { error: "Too many requests. Please try again soon." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } }
    );
  }
  const status = await loadHelpdeskStatus(cardId);
  if (!status) return NextResponse.json({ error: "Card not found" }, { status: 404 });
  return NextResponse.json(
    { ...status, voiceEnabled: voiceAgentConfig() !== null },
    { headers: { "Cache-Control": "no-store" } }
  );
}
