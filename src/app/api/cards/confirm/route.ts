import { NextResponse } from "next/server";
import { z } from "zod";
import { dbQuery } from "@/lib/db/pool";
import { EditsSchema, finaliseDraft } from "@/lib/intake/confirm";
import { readDraft } from "@/lib/intake/draft-token";
import { checkRateLimit, clientIp } from "@/lib/intake/guards";
import { saveCard } from "@/lib/intake/save-card";
import { apiError, voiceErrorResponse } from "@/lib/intake/voice-http";
import { defaultVoiceDeps, loadEvent } from "@/lib/intake/voice-pipeline";
import { signClaim } from "@/lib/participant/claim";
import type { ConfirmCardResponse } from "@/types/pramaan";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const LIMIT_PER_MINUTE = 30;
const MAX_BODY_BYTES = 64 * 1024;

const ConfirmSchema = z.object({
  eventId: z.string().uuid(),
  draftToken: z.string().min(1),
  edits: EditsSchema.default({}),
});

/** Saves a draft its holder has checked. Public, like the intake routes. */
export async function POST(request: Request): Promise<NextResponse> {
  const declared = Number(request.headers.get("content-length") ?? NaN);
  if (!(declared > 0)) return apiError(411, "Content-Length is required.", "LENGTH_REQUIRED");
  if (declared > MAX_BODY_BYTES) return apiError(413, "The request is too large.", "TOO_LARGE");

  const limit = checkRateLimit(`cards-confirm:${clientIp(request)}`, LIMIT_PER_MINUTE, 60_000);
  if (!limit.ok) {
    return apiError(429, "Too many requests. Please wait and try again.", "RATE_LIMITED", {
      "Retry-After": String(limit.retryAfterSeconds),
    });
  }

  const parsed = ConfirmSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return apiError(400, "The badge details are not valid.", "BAD_REQUEST");
  const { eventId, draftToken, edits } = parsed.data;

  const signed = readDraft(draftToken);
  if (!signed || signed.eventId !== eventId) {
    return apiError(400, "This badge has expired. Please start again.", "DRAFT_EXPIRED");
  }

  try {
    const event = await loadEvent(eventId, defaultVoiceDeps);
    const saved = await saveCard(finaliseDraft(signed, edits, event.requiredFields), dbQuery);
    const response: ConfirmCardResponse = { ...saved, claimToken: signClaim(saved.cardId) };
    return NextResponse.json(response, { status: 201 });
  } catch (err) {
    return voiceErrorResponse("cards-confirm", err);
  }
}
