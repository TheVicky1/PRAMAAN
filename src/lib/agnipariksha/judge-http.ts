import { NextResponse } from "next/server";
import type { z } from "zod";
import { checkRateLimit } from "@/lib/intake/guards";
import { verifyJudgeToken } from "./judge-link";

export function judgeError(status: number, error: string, code: string): NextResponse {
  return NextResponse.json({ error, code }, { status });
}

/** Runs `handler` only for a valid private link, within `perMinute` requests. */
export async function withJudge(
  request: Request,
  action: string,
  perMinute: number,
  handler: (volunteerId: string) => Promise<NextResponse>
): Promise<NextResponse> {
  const volunteerId = verifyJudgeToken(request.headers.get("x-judge-token"));
  if (!volunteerId) return judgeError(401, "This link is not valid.", "INVALID_LINK");
  const limited = checkRateLimit(`agni-${action}:${volunteerId}`, perMinute, 60_000);
  if (!limited.ok) {
    return NextResponse.json(
      { error: "Too many tries. Please wait a minute.", code: "RATE_LIMITED" },
      { status: 429, headers: { "Retry-After": String(limited.retryAfterSeconds) } }
    );
  }
  try {
    return await handler(volunteerId);
  } catch (error) {
    console.error(`Agnipariksha ${action} failed:`, error instanceof Error ? error.message : "unknown");
    return judgeError(502, "Something went wrong. Please try again.", "FAILED");
  }
}

export async function parseBody<T extends z.ZodTypeAny>(
  request: Request,
  schema: T
): Promise<z.infer<T> | null> {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  return parsed.success ? parsed.data : null;
}
