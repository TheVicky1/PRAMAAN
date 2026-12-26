import { beforeEach, describe, expect, it } from "vitest";
import {
  MAX_UPLOAD_BYTES,
  checkRateLimit,
  clientIp,
  hasAllowedType,
  isTooLarge,
  resetRateLimits,
} from "@/lib/intake/guards";

describe("intake guards", () => {
  beforeEach(() => resetRateLimits());

  it("reads the first x-forwarded-for address, else unknown", () => {
    const withHeader = new Request("http://localhost/x", {
      headers: { "x-forwarded-for": " 203.0.113.7 , 10.0.0.1" },
    });
    expect(clientIp(withHeader)).toBe("203.0.113.7");
    expect(clientIp(new Request("http://localhost/x"))).toBe("unknown");
    const empty = new Request("http://localhost/x", { headers: { "x-forwarded-for": " " } });
    expect(clientIp(empty)).toBe("unknown");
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
