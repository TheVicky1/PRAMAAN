import { NextResponse } from "next/server";
import { z } from "zod";
import { readReadBack } from "@/lib/intake/draft-token";
import { checkRateLimit, clientIp } from "@/lib/intake/guards";
import { apiError, voiceErrorResponse } from "@/lib/intake/voice-http";
import { synthesizeSpeech } from "@/lib/sarvam";
import type { ReadBackResponse } from "@/types/pramaan";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const LIMIT_PER_MINUTE = 60;
/** Anyone can get their own words signed through a correction, and every sound spends credits. */
const EVERYONE = { limit: 3000, windowMs: 24 * 60 * 60_000 };
/** 2,400 letters of read-back, three bytes each, in base64. */
const MAX_BODY_BYTES = 16 * 1024;

const BodySchema = z.object({ token: z.string().min(1) });

/** The audio for a read-back that is already on the screen. Speaks only text the server signed. */
export async function POST(request: Request): Promise<NextResponse> {
  const declared = Number(request.headers.get("content-length") ?? NaN);
  if (!(declared > 0)) return apiError(411, "Content-Length is required.", "LENGTH_REQUIRED");
  if (declared > MAX_BODY_BYTES) return apiError(413, "The request is too large.", "TOO_LARGE");

  const tooMany = ({ retryAfterSeconds }: { retryAfterSeconds: number }) =>
    apiError(429, "Too many requests. Please wait and try again.", "RATE_LIMITED", { "Retry-After": String(retryAfterSeconds) });
  const limit = checkRateLimit(`read-back:${clientIp(request)}`, LIMIT_PER_MINUTE, 60_000);
  if (!limit.ok) return tooMany(limit);

  const body = BodySchema.safeParse(await request.json().catch(() => null));
  const readBack = body.success ? readReadBack(body.data.token) : null;
  if (!readBack) return apiError(400, "This badge has expired. Please start again.", "DRAFT_EXPIRED");

  // Counted last, so bad requests do not use up everyone's day.
  const everyone = checkRateLimit("read-back-all", EVERYONE.limit, EVERYONE.windowMs);
  if (!everyone.ok) return tooMany(everyone);

  try {
    const { audioBase64 } = await synthesizeSpeech(readBack);
    return NextResponse.json({ audioBase64 } satisfies ReadBackResponse);
  } catch (err) {
    return voiceErrorResponse("read-back", err);
  }
}
