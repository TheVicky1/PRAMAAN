import { createHmac, timingSafeEqual } from "node:crypto";
import { getAuthSecret } from "@/lib/auth/session";
import { isValidUuid } from "@/lib/safety/gov-id-guard";

/**
 * Private link for one volunteer. There is no login, so the signature is what
 * stops anyone else from judging (or seeing) that person's names.
 */
function sign(volunteerId: string): string {
  // The prefix keeps this signature from being valid as any other token.
  return createHmac("sha256", getAuthSecret())
    .update(`agnipariksha-judge:${volunteerId}`)
    .digest("base64url");
}

export function createJudgeToken(volunteerId: string): string {
  const id = volunteerId.toLowerCase();
  return `${id}.${sign(id)}`;
}

/** Path to send the volunteer to after they submit (#18). */
export function judgePath(volunteerId: string): string {
  return `/agnipariksha/judge?t=${encodeURIComponent(createJudgeToken(volunteerId))}`;
}

/** Returns the volunteer id, or null when the token is not one we signed. */
export function verifyJudgeToken(token: string | null | undefined): string | null {
  const [id, sig, extra] = (token ?? "").split(".");
  if (!id || !sig || extra !== undefined || !isValidUuid(id)) return null;
  const given = Buffer.from(sig, "utf8");
  const expected = Buffer.from(sign(id), "utf8");
  return given.length === expected.length && timingSafeEqual(given, expected) ? id : null;
}
