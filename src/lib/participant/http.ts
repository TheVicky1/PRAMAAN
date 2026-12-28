import { NextResponse } from "next/server";
import type { z } from "zod";
import { checkRateLimit, clientIp } from "@/lib/intake/guards";
import { apiError } from "@/lib/intake/voice-http";

const MINUTE_MS = 60_000;

/** Replies about a person must not be kept by a browser or a proxy. */
export const personal = (body: object, status = 200) =>
  NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

export const notLoggedIn = () => apiError(401, "Please log in.", "NOT_LOGGED_IN");

/** The answer to send when `key` was used too often in the last minute, or null. */
export function tooMany(key: string, limit: number) {
  const { ok, retryAfterSeconds } = checkRateLimit(key, limit, MINUTE_MS);
  if (ok) return null;
  return apiError(429, "Too many tries. Please wait a minute and try again.", "RATE_LIMITED", {
    "Retry-After": String(retryAfterSeconds),
  });
}

/**
 * Another website could log a visitor in to its own account, and the visitor's
 * badge would then be saved there. Browsers say where a request came from.
 */
export function fromAnotherSite(request: Request) {
  const site = request.headers.get("sec-fetch-site");
  if (!site || site === "same-origin" || site === "none") return null;
  return apiError(403, "Open this from the PRAMAAN website.", "WRONG_SITE");
}

/** Site, limit and input checks for a public POST route. `failed` is the answer to send. */
export async function readInput<S extends z.ZodTypeAny>(
  request: Request,
  schema: S,
  limit: { name: string; perMinute: number }
): Promise<{ data: z.output<S>; failed?: undefined } | { data?: undefined; failed: NextResponse }> {
  // People at one event share an address, so this limit is not tight.
  const refused = fromAnotherSite(request) ?? tooMany(`${limit.name}:${clientIp(request)}`, limit.perMinute);
  if (refused) return { failed: refused };
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (parsed.success) return { data: parsed.data };
  const issue = parsed.error.issues[0];
  const message = issue.path.length > 0 ? issue.message : "Send the details as JSON.";
  return { failed: apiError(400, message, "BAD_REQUEST") };
}

/** Logs the kind of failure only. Database messages can hold an email address. */
export function serverError(route: string, error: unknown) {
  console.error(`[participant-${route}] failed`, error instanceof Error ? error.name : "unknown");
  return apiError(500, "Something went wrong. Please try again.", "INTERNAL_ERROR");
}
