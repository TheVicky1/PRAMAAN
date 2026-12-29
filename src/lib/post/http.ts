// Checks shared by the three post routes. They are open to anyone and spend Sarvam credits.

import type { NextResponse } from "next/server";
import { z } from "zod";
import { checkRateLimit, clientIp } from "@/lib/intake/guards";
import { LanguageCodeSchema, apiError } from "@/lib/intake/voice-http";
import type { ApiErrorResponse } from "@/types/pramaan";
import { MAX_NAMES, NAME_LIMIT } from "./names";
import { ANSWER_LIMIT, VOICES } from "./posts";

const DAY = 24 * 60 * 60_000;
/** For all visitors together, so one bad day can't empty the account. */
const EVERYONE_PER_DAY = 6000;

export function tooMany(request: Request, route: string, perMinute: number): NextResponse<ApiErrorResponse> | null {
  const mine = checkRateLimit(`${route}:${clientIp(request)}`, perMinute, 60_000);
  // Counted only for calls that got through, so a flood from one place does not use up everyone's day.
  const limit = mine.ok ? checkRateLimit("post-all", EVERYONE_PER_DAY, DAY) : mine;
  return limit.ok ? null : apiError(429, "Too many requests. Please wait and try again.", "RATE_LIMITED", { "Retry-After": String(limit.retryAfterSeconds) });
}

/** A spelling goes to the writer as it is, so it may only look like a name. Others are left out, and the post is still written. */
const SPELLING = /^[\p{L}\p{M}\p{N}\u200c\u200d .'’&+-]+$/u;

const MAX_BODY_BYTES = 64 * 1024;

/** The body, or the answer to send when it can't be used. */
export async function readBody<T>(request: Request, schema: z.ZodType<T, z.ZodTypeDef, unknown>): Promise<{ data: T } | { problem: NextResponse<ApiErrorResponse> }> {
  const declared = Number(request.headers.get("content-length") ?? NaN);
  if (!(declared > 0)) return { problem: apiError(411, "Content-Length is required.", "LENGTH_REQUIRED") };
  if (declared > MAX_BODY_BYTES) return { problem: apiError(413, "The request is too large.", "TOO_LARGE") };
  const parsed = schema.safeParse(await request.json().catch(() => null));
  return parsed.success ? { data: parsed.data } : { problem: apiError(400, "The post details are not valid.", "BAD_REQUEST") };
}

export const AboutSchema = z.object({
  voice: z.enum(VOICES),
  languageCode: LanguageCodeSchema,
  event: z.string().trim().max(200),
  said: z.array(z.string().trim().min(1).max(ANSWER_LIMIT)).min(1).max(3),
  // The person's own name comes on top.
  names: z.array(z.string().trim().min(1).max(NAME_LIMIT)).max(MAX_NAMES + 1).transform((names) => names.filter((name) => SPELLING.test(name))).optional(),
});
