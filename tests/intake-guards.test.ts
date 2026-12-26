import { beforeEach, describe, expect, it } from "vitest";
import {
  MAX_RATE_LIMIT_KEYS,
  MAX_UPLOAD_BYTES,
  checkRateLimit,
  clientIp,
  hasAllowedType,
  isTooLarge,
  rateLimitKeyCount,
  resetRateLimits,
} from "@/lib/intake/guards";

describe("intake guards", () => {
  beforeEach(() => resetRateLimits());

  it("keys on the proxy-added address, not one the client can type", () => {
    const spoofed = new Request("http://localhost/x", {
      headers: { "x-forwarded-for": "1.1.1.1, 9.9.9.9 , 203.0.113.7" },
    });
    expect(clientIp(spoofed)).toBe("203.0.113.7");
    const single = new Request("http://localhost/x", { headers: { "x-forwarded-for": " 198.51.100.4 " } });
    expect(clientIp(single)).toBe("198.51.100.4");
    expect(clientIp(new Request("http://localhost/x"))).toBe("unknown");
    const empty = new Request("http://localhost/x", { headers: { "x-forwarded-for": " , " } });
    expect(clientIp(empty)).toBe("unknown");
  });

  it("PRAMAAN_PROXY_HOPS picks an entry further from the right", () => {
    const req = new Request("http://localhost/x", {
      headers: { "x-forwarded-for": "6.6.6.6, 203.0.113.7, 10.0.0.1" },
    });
    process.env.PRAMAAN_PROXY_HOPS = "2";
    try {
      expect(clientIp(req)).toBe("203.0.113.7");
      process.env.PRAMAAN_PROXY_HOPS = "9";
      expect(clientIp(req)).toBe("6.6.6.6");
      process.env.PRAMAAN_PROXY_HOPS = "abc";
      expect(clientIp(req)).toBe("10.0.0.1");
    } finally {
      delete process.env.PRAMAAN_PROXY_HOPS;
    }
  });

  it("forgets expired keys and never tracks more than the cap", () => {
    for (let i = 0; i < 50; i++) checkRateLimit(`old-${i}`, 1, 1_000, 0);
    expect(rateLimitKeyCount()).toBe(50);
    checkRateLimit("fresh", 1, 1_000, 60_000);
    expect(rateLimitKeyCount()).toBe(1);
    for (let i = 0; i < MAX_RATE_LIMIT_KEYS + 500; i++) checkRateLimit(`k-${i}`, 1, 600_000, 70_000);
    expect(rateLimitKeyCount()).toBeLessThanOrEqual(MAX_RATE_LIMIT_KEYS);
  });

  it("allows up to the limit, then blocks with a retry time", () => {
    const now = 1_000_000;
    expect(checkRateLimit("k", 2, 60_000, now)).toEqual({ ok: true, retryAfterSeconds: 0 });
    expect(checkRateLimit("k", 2, 60_000, now + 1_000).ok).toBe(true);
    expect(checkRateLimit("k", 2, 60_000, now + 30_500)).toEqual({ ok: false, retryAfterSeconds: 30 });
    expect(checkRateLimit("k", 2, 60_000, now + 59_999).retryAfterSeconds).toBe(1);
  });

  it("opens a new window after the old one ends and keeps keys apart", () => {
    const now = 5_000;
    expect(checkRateLimit("a", 1, 1_000, now).ok).toBe(true);
    expect(checkRateLimit("a", 1, 1_000, now + 999).ok).toBe(false);
    expect(checkRateLimit("b", 1, 1_000, now + 999).ok).toBe(true);
    expect(checkRateLimit("a", 1, 1_000, now + 1_000).ok).toBe(true);
  });

  it("resetRateLimits clears every bucket", () => {
    expect(checkRateLimit("a", 1, 60_000, 0).ok).toBe(true);
    expect(checkRateLimit("a", 1, 60_000, 1).ok).toBe(false);
    resetRateLimits();
    expect(checkRateLimit("a", 1, 60_000, 2).ok).toBe(true);
  });

  it("treats only sizes above the cap as too large", () => {
    expect(MAX_UPLOAD_BYTES).toBe(5 * 1024 * 1024);
    expect(isTooLarge({ size: MAX_UPLOAD_BYTES })).toBe(false);
    expect(isTooLarge({ size: MAX_UPLOAD_BYTES + 1 })).toBe(true);
    expect(isTooLarge({ size: 11 }, 10)).toBe(true);
  });

  it("matches mime types without parameters or case", () => {
    const allowed = ["audio/webm", "audio/wav"];
    expect(hasAllowedType({ type: "audio/webm;codecs=opus" }, allowed)).toBe(true);
    expect(hasAllowedType({ type: "Audio/WAV" }, allowed)).toBe(true);
    expect(hasAllowedType({ type: "video/mp4" }, allowed)).toBe(false);
    expect(hasAllowedType({ type: "" }, allowed)).toBe(false);
  });
});
