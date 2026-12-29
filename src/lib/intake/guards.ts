// Guards shared by the no-login intake routes: upload size and a small
// per-key rate limit. The limiter is in memory, so it is per server instance.
// That is enough for one Render instance; a shared store would be needed to
// scale out.

import { isIP } from "node:net";

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

interface Bucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, Bucket>();

export interface RateLimitResult {
  ok: boolean;
  retryAfterSeconds: number;
}

/**
 * Address used as the rate-limit key.
 *
 * x-forwarded-for is a list: each proxy appends the address it received the
 * request from. Entries on the left can be typed by the client, so the first
 * one must not be trusted (a new made-up value per request would dodge the
 * limit). The entry our own proxy appended is on the right. By default the
 * rightmost entry is used. If the host puts more than one proxy in front of
 * the app, set PRAMAAN_PROXY_HOPS to that number so the client's address is
 * picked (2 = second from the right). Too small a number only makes more
 * people share one allowance; it never lets a client pick its own key.
 *
 * On the live host the app also sits behind Cloudflare, and the rightmost
 * entry is then one of a few shared proxy addresses, so every visitor would
 * share one allowance. Cloudflare puts the visitor's address in
 * cf-connecting-ip. It sets that header itself and refuses a request that
 * brings its own (checked on the live host: the edge answers 403). It is used
 * when it holds exactly one address, and anything else falls back to the list.
 * On a host with no such edge in front, a client could type this header.
 */
export function clientIp(request: Request): string {
  const fromEdge = request.headers.get("cf-connecting-ip") ?? "";
  if (fromEdge.length <= 64 && isIP(fromEdge) !== 0) return fromEdge;
  const parts = (request.headers.get("x-forwarded-for") ?? "")
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
  if (parts.length === 0) return "unknown";
  const configured = Number(process.env.PRAMAAN_PROXY_HOPS);
  const hops = Number.isInteger(configured) && configured >= 1 ? configured : 1;
  const picked = parts[Math.max(0, parts.length - hops)];
  return picked.slice(0, 64);
}

/** Upper bound on tracked keys, so the map cannot grow without limit. */
export const MAX_RATE_LIMIT_KEYS = 20_000;
let lastSweep = 0;

function sweep(now: number): void {
  if (now - lastSweep < 30_000 && buckets.size < MAX_RATE_LIMIT_KEYS) return;
  lastSweep = now;
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }
  // Still full of live keys: drop the oldest entries first.
  for (const key of buckets.keys()) {
    if (buckets.size < MAX_RATE_LIMIT_KEYS) break;
    buckets.delete(key);
  }
}

/** Test helper: number of keys being tracked. */
export function rateLimitKeyCount(): number {
  return buckets.size;
}

/**
 * Fixed-window counter. Returns ok=false once `limit` calls have been made
 * for `key` inside the current window.
 */
export function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number,
  now: number = Date.now()
): RateLimitResult {
  sweep(now);
  const bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { ok: true, retryAfterSeconds: 0 };
  }
  if (bucket.count >= limit) {
    return {
      ok: false,
      retryAfterSeconds: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)),
    };
  }
  bucket.count += 1;
  return { ok: true, retryAfterSeconds: 0 };
}

/** Undo one counted call, for work that failed and should not use up the limit. */
export function giveBackRateLimit(key: string): void {
  const bucket = buckets.get(key);
  if (bucket && bucket.count > 0) bucket.count -= 1;
}

/** Test helper. */
export function resetRateLimits(): void {
  buckets.clear();
  lastSweep = 0;
}

export function isTooLarge(
  file: { size: number },
  maxBytes: number = MAX_UPLOAD_BYTES
): boolean {
  return file.size > maxBytes;
}

export function hasAllowedType(
  file: { type: string },
  allowed: readonly string[]
): boolean {
  const type = file.type.split(";")[0]?.trim().toLowerCase() ?? "";
  return allowed.includes(type);
}
