import { createHmac, timingSafeEqual } from "node:crypto";
import { getAuthSecret } from "./session";

export type TokenKind = "card-draft" | "read-back" | "card-claim" | "participant-session";

function signature(kind: TokenKind, encoded: string): string {
  // The prefix keeps every kind, and organiser sessions, which share a secret, from standing in for each other.
  return createHmac("sha256", getAuthSecret()).update(`${kind}:${encoded}`).digest("base64url");
}

export function signToken(kind: TokenKind, payload: object, ttlSeconds: number, now: number = Date.now()): string {
  const exp = Math.floor(now / 1000) + ttlSeconds;
  const encoded = Buffer.from(JSON.stringify({ ...payload, exp }), "utf8").toString("base64url");
  return `${encoded}.${signature(kind, encoded)}`;
}

/** The payload, or null when the token was changed, has expired or is of another kind. */
export function readToken<T>(kind: TokenKind, token: string, now: number = Date.now()): T | null {
  const [encoded, given, ...rest] = token.split(".");
  if (!encoded || !given || rest.length > 0) return null;
  const expected = Buffer.from(signature(kind, encoded));
  const actual = Buffer.from(given);
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return null;
  // Signed by us, so the shape can be trusted from here.
  const { exp, ...payload } = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as { exp: number };
  return exp > Math.floor(now / 1000) ? (payload as T) : null;
}
