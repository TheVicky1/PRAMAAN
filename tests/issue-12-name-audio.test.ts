import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/sarvam", async (original) => ({ ...(await original<object>()), synthesizeSpeech: vi.fn() }));
vi.mock("@/lib/sarvam/voices", () => ({ speakWithClonedVoice: vi.fn() }));
vi.mock("@/lib/db/pool", () => ({ dbQuery: vi.fn() }));

import { GET } from "@/app/api/verify/[cardId]/audio/route";
import { GET as verifyCard } from "@/app/api/verify/[cardId]/route";
import { dbQuery } from "@/lib/db/pool";
import { resetRateLimits } from "@/lib/intake/guards";
import { synthesizeSpeech } from "@/lib/sarvam";
import { SarvamApiError } from "@/lib/sarvam/client";
import { speakWithClonedVoice } from "@/lib/sarvam/voices";
import { MAX_KEPT, NEW_AUDIO_PER_DAY, clearNameAudioCache } from "@/lib/voice/name-audio";

const CARD_ID = "33333333-3333-4333-8333-333333333333";
const db = vi.mocked(dbQuery);
const bulbul = vi.mocked(synthesizeSpeech);
const cloned = vi.mocked(speakWithClonedVoice);
const base64 = (text: string) => Buffer.from(text).toString("base64");

let card: Record<string, unknown> | null;
let fixes: unknown[];

beforeEach(() => {
  vi.resetAllMocks();
  resetRateLimits();
  clearNameAudioCache();
  vi.spyOn(console, "error").mockImplementation(() => {});
  card = { status: "valid", language_code: "hi-IN", full_name_en: "Aarav Sharma", full_name_native: "आरव शर्मा", cloned_voice_id: null };
  fixes = [];
  db.mockImplementation((async (sql: string) => ({
    rows: sql.includes("pronunciation_fixes") ? fixes : card ? [card] : [],
  })) as unknown as typeof dbQuery);
  bulbul.mockResolvedValue({ audioBase64: base64("bulbul-sound"), languageCodeUsed: "hi-IN", truncated: false });
});

afterEach(() => {
  vi.useRealTimers();
});

const from = (i: number) => ({ "x-forwarded-for": `10.0.${i >> 8}.${i & 255}` });
const hear = (id = CARD_ID, headers: Record<string, string> = {}) =>
  GET(new Request(`http://localhost/api/verify/${id}/audio`, { headers }), { params: Promise.resolve({ cardId: id }) });

describe("GET /api/verify/[cardId]/audio", () => {
  it("says the name of an approved card and keeps the sound", async () => {
    const response = await hear();
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("audio/wav");
    expect(await response.text()).toBe("bulbul-sound");
    expect(bulbul).toHaveBeenCalledWith({ text: "आरव शर्मा", languageCode: "hi-IN" });
    await hear();
    expect(bulbul).toHaveBeenCalledTimes(1);
  });

  it("makes the sound once when many people scan together", async () => {
    await Promise.all([hear(), hear(), hear()]);
    expect(bulbul).toHaveBeenCalledTimes(1);
  });

  it("uses the accepted respelling", async () => {
    fixes = [{ original_name: "Sharma", accepted_respelling: "शरमा" }];
    await hear();
    expect(bulbul.mock.calls[0][0].text).toBe("आरव शरमा");
  });

  it.each(["pending", "flagged", "revoked", "expired"])("stays silent for a %s card", async (status) => {
    await hear();
    card!.status = status;
    const response = await hear();
    expect([response.status, (await response.json()).code]).toEqual([409, "CARD_NOT_VALID"]);
    expect(bulbul).toHaveBeenCalledTimes(1);
  });

  it("does not play a cloned voice while anyone can send one", async () => {
    card!.cloned_voice_id = "svc-1";
    expect(await (await hear()).text()).toBe("bulbul-sound");
    expect(cloned).not.toHaveBeenCalled();
  });

  it("makes one sound however the card id is typed", async () => {
    const id = "abcdefab-cdef-4abc-8def-abcdefabcdef";
    for (const typed of [id, id.toUpperCase(), id.replace("abcdefab", "ABCDefab")]) {
      expect((await hear(typed)).status).toBe(200);
    }
    expect(bulbul).toHaveBeenCalledTimes(1);
  });

  it("answers the part requests Safari makes", async () => {
    const part = await hear(CARD_ID, { range: "bytes=0-1" });
    expect(part.status).toBe(206);
    expect(part.headers.get("content-range")).toBe("bytes 0-1/12");
    expect(await part.text()).toBe("bu");
    expect(await (await hear(CARD_ID, { range: "bytes=7-" })).text()).toBe("sound");
    expect(await (await hear(CARD_ID, { range: "bytes=-5" })).text()).toBe("sound");
    expect(await (await hear(CARD_ID, { range: "bytes=7-999" })).text()).toBe("sound");
    expect((await hear(CARD_ID, { range: "bytes=99-" })).status).toBe(416);
    expect((await hear(CARD_ID, { range: "lines=1-2" })).status).toBe(200);
  });

  it("refuses bad ids and unknown cards", async () => {
    expect((await hear("nope")).status).toBe(400);
    card = null;
    expect((await hear()).status).toBe(404);
    expect(bulbul).not.toHaveBeenCalled();
  });

  it("limits new sounds per address, but not kept ones", async () => {
    for (let i = 0; i < 60; i++) {
      card!.full_name_native = `नाम ${i}`;
      expect((await hear()).status).toBe(200);
    }
    card!.full_name_native = "नया नाम";
    const refused = await hear();
    expect(refused.status).toBe(429);
    expect(Number(refused.headers.get("retry-after"))).toBeLessThanOrEqual(60);
    expect((await hear(CARD_ID, from(1))).status).toBe(200);
    expect((await hear()).status).toBe(200);
    expect(bulbul).toHaveBeenCalledTimes(61);
  });

  it("still limits all requests from one address", async () => {
    let last = await hear();
    for (let i = 0; i < 600; i++) last = await hear();
    expect(last.status).toBe(429);
  });

  it("drops the sound that was played longest ago", async () => {
    const play = (i: number) => {
      card!.full_name_native = `नाम ${i}`;
      return hear(CARD_ID, from(i));
    };
    for (let i = 0; i < MAX_KEPT; i++) await play(i);
    await play(0);
    // One more than fits. A new day, so the daily limit is not in the way.
    resetRateLimits();
    await play(MAX_KEPT);
    bulbul.mockClear();
    await play(0);
    expect(bulbul).not.toHaveBeenCalled();
    await play(1);
    expect(bulbul).toHaveBeenCalledTimes(1);
  });

  it("stops making new sounds at the daily limit but still plays kept ones", async () => {
    for (let i = 0; i < NEW_AUDIO_PER_DAY; i++) {
      card!.full_name_native = `नाम ${i}`;
      await hear(CARD_ID, from(i));
    }
    expect((await hear(CARD_ID, from(5000))).status).toBe(200);
    card!.full_name_native = "नया नाम";
    expect((await hear(CARD_ID, from(5001))).status).toBe(429);
    expect(bulbul).toHaveBeenCalledTimes(NEW_AUDIO_PER_DAY);
  });

  it("does not count failed sounds against the day", async () => {
    bulbul.mockRejectedValue(new SarvamApiError("x", 500, "/text-to-speech"));
    for (let i = 0; i < NEW_AUDIO_PER_DAY; i++) {
      card!.full_name_native = `नाम ${i}`;
      expect((await hear(CARD_ID, from(i))).status).toBe(502);
    }
    bulbul.mockResolvedValue({ audioBase64: base64("back"), languageCodeUsed: "hi-IN", truncated: false });
    card!.full_name_native = "नया नाम";
    expect((await hear(CARD_ID, from(5000))).status).toBe(200);
  });

  it("waits a little after a failure before asking Sarvam again", async () => {
    vi.useFakeTimers();
    bulbul.mockRejectedValueOnce(new SarvamApiError("x", 500, "/text-to-speech"));
    expect((await hear()).status).toBe(502);
    expect((await hear()).status).toBe(502);
    expect(bulbul).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(10_000);
    expect((await hear()).status).toBe(200);
    expect(bulbul).toHaveBeenCalledTimes(2);
  });

  it("reports a Sarvam failure without details", async () => {
    bulbul.mockRejectedValue(new SarvamApiError("secret detail", 500, "/text-to-speech"));
    const response = await hear();
    expect(response.status).toBe(502);
    expect(await response.text()).not.toContain("secret");
  });
});

describe("GET /api/verify/[cardId]", () => {
  const verify = async () =>
    (await verifyCard(new Request("http://localhost"), { params: Promise.resolve({ cardId: CARD_ID }) })).json();

  it("points to the sound only when the card is approved", async () => {
    card = { ...card, card_id: CARD_ID, voice_clip_url: null };
    expect((await verify()).audioUrl).toBe(`/api/verify/${CARD_ID}/audio`);
    card.status = "revoked";
    expect((await verify()).audioUrl).toBeNull();
  });
});
