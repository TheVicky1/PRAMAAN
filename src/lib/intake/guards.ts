// Guards shared by the no-login intake routes: upload size and a small
// per-key rate limit. The limiter is in memory, so it is per server instance.
// That is enough for one Render instance; a shared store would be needed to
// scale out.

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

/** First address in x-forwarded-for (Render sets it), else "unknown". */
export function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  const first = forwarded?.split(",")[0]?.trim();
  return first || "unknown";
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

/** Test helper. */
export function resetRateLimits(): void {
  buckets.clear();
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
