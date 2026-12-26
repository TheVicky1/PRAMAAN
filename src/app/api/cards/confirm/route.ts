import { NextResponse } from "next/server";
import { z } from "zod";
import { confirmCard } from "@/lib/intake/confirm-card";
import { contentLengthProblem } from "@/lib/intake/content-length";
import { openDraft } from "@/lib/intake/draft-token";
import { checkRateLimit, clientIp } from "@/lib/intake/guards";
import { apiError, voiceErrorResponse } from "@/lib/intake/voice-http";
import type { ConfirmCardRequest, ConfirmCardResponse } from "@/types/pramaan";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ROUTE = "cards-confirm";
const MAX_TOKEN_CHARS = 32_000;
/** A whole venue can share one address, so this is well above one person's needs. */
const LIMIT_PER_MINUTE = 60;

const BodySchema: z.ZodType<ConfirmCardRequest> = z.object({
  eventId: z.string().uuid(),
  draftToken: z.string().min(1).max(MAX_TOKEN_CHARS),
});

/** Saves a voice draft once its holder says it is right. No login. */
export async function POST(request: Request): Promise<NextResponse> {
  const sizeProblem = contentLengthProblem(request, MAX_TOKEN_CHARS);
  if (sizeProblem === 411) return apiError(411, "Content-Length is required.", "LENGTH_REQUIRED");
  if (sizeProblem === 413) return apiError(413, "The request is too large.", "BODY_TOO_LARGE");

  const limit = checkRateLimit(`${ROUTE}:${clientIp(request)}`, LIMIT_PER_MINUTE, 60_000);
  if (!limit.ok) {
    return apiError(429, "Too many requests. Please wait and try again.", "RATE_LIMITED", {
      "Retry-After": String(limit.retryAfterSeconds),
    });
  }

  const body = BodySchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return apiError(400, "eventId and draftToken are required.", "BAD_REQUEST");

  try {
    const signed = openDraft(body.data.draftToken);
    if (!signed || signed.eventId !== body.data.eventId) {
      return apiError(400, "This card is too old to save. Please record again.", "BAD_DRAFT_TOKEN");
    }
    const { created, ...saved } = await confirmCard(signed);
    return NextResponse.json<ConfirmCardResponse>(saved, { status: created ? 201 : 200 });
  } catch (err) {
    return voiceErrorResponse(ROUTE, err);
  }
}
