import { NextResponse } from "next/server";
import { z } from "zod";
import { checkRateLimit, clientIp } from "@/lib/intake/guards";
import { runNameIntake } from "@/lib/intake/name-intake";
import { LanguageCodeSchema, apiError, voiceErrorResponse } from "@/lib/intake/voice-http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ROUTE = "name-intake";
const LIMIT_PER_MINUTE = 20;
const MAX_BODY_BYTES = 8 * 1024;

const BodySchema = z.object({
  eventId: z.string().uuid(),
  languageCode: LanguageCodeSchema,
  fullNameEn: z.string().trim().min(1).max(120),
  fullNameNative: z.string().trim().max(200),
});

/** Starts a badge from the name on a post, without a recording. Nothing is saved until the person confirms it. */
export async function POST(request: Request): Promise<NextResponse> {
  const declared = Number(request.headers.get("content-length") ?? NaN);
  if (!(declared > 0)) return apiError(411, "Content-Length is required.", "LENGTH_REQUIRED");
  if (declared > MAX_BODY_BYTES) return apiError(413, "The request is too large.", "TOO_LARGE");

  const limit = checkRateLimit(`${ROUTE}:${clientIp(request)}`, LIMIT_PER_MINUTE, 60_000);
  if (!limit.ok) {
    return apiError(429, "Too many requests. Please wait and try again.", "RATE_LIMITED", { "Retry-After": String(limit.retryAfterSeconds) });
  }
  const parsed = BodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return apiError(400, "The name is not valid.", "BAD_REQUEST");
  try {
    return NextResponse.json(await runNameIntake(parsed.data));
  } catch (err) {
    return voiceErrorResponse(ROUTE, err);
  }
}
