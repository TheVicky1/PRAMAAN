import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/sarvam", async (original) => ({ ...(await original<object>()), synthesizeSpeech: vi.fn(), transliterateName: vi.fn() }));
vi.mock("@/lib/db/pool", () => ({ dbQuery: vi.fn() }));

import { POST } from "@/app/api/post/voice/route";
import { dbQuery } from "@/lib/db/pool";
import { resetRateLimits } from "@/lib/intake/guards";
import { synthesizeSpeech, transliterateName } from "@/lib/sarvam";
import { SarvamApiError } from "@/lib/sarvam/client";
import { clearNameAudioCache, nameAudio } from "@/lib/voice/name-audio";
import { CONVERSIONS_PER_MINUTE, NEW_HELLOS_PER_ADDRESS, NEW_HELLOS_PER_DAY, clearHelloCache, helloLine } from "@/lib/voice/hello";
import { SCRIPTS_PER_MINUTE, take } from "@/lib/post/share";
import { SUPPORTED_LANGUAGES } from "@/types/pramaan";

const db = vi.mocked(dbQuery);
const bulbul = vi.mocked(synthesizeSpeech);
const convert = vi.mocked(transliterateName);
let fixes: unknown[];

beforeEach(() => {
  vi.resetAllMocks();
  resetRateLimits();
  clearNameAudioCache();
  clearHelloCache();
  vi.spyOn(console, "error").mockImplementation(() => {});
  fixes = [];
  db.mockImplementation((async () => ({ rows: fixes })) as unknown as typeof dbQuery);
  bulbul.mockResolvedValue({ audioBase64: "c291bmQ=", languageCodeUsed: "hi-IN", truncated: false });
  convert.mockResolvedValue("ऐश्वर्या मिश्रा");
});

function say(body: unknown, address = "1.1.1.1", headers: Record<string, string> = {}) {
  const text = typeof body === "string" ? body : JSON.stringify(body);
  return POST(new Request("http://localhost/api/post/voice", {
    method: "POST",
    headers: { "Content-Type": "application/json", "Content-Length": String(Buffer.byteLength(text)), "x-forwarded-for": address, ...headers },
    body: text,
  }));
}
const spoken = () => bulbul.mock.calls.map(([params]) => params.text);

describe("POST /api/post/voice", () => {
  it("says hello with a name in its own script", async () => {
    const response = await say({ name: "ऐश्वर्या मिश्रा", languageCode: "hi-IN" });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ audioBase64: "c291bmQ=" });
    expect(bulbul).toHaveBeenCalledWith({ text: "नमस्ते, मैं ऐश्वर्या मिश्रा हूँ।", languageCode: "hi-IN" });
    expect(convert).not.toHaveBeenCalled();
  });

  it("writes an English name in the person's script first", async () => {
    await say({ name: "Aishwarya Mishra", languageCode: "hi-IN" });
    expect(convert).toHaveBeenCalledWith({ input: "Aishwarya Mishra", sourceLanguageCode: "en-IN", targetLanguageCode: "hi-IN" });
    expect(spoken()).toEqual(["नमस्ते, मैं ऐश्वर्या मिश्रा हूँ।"]);
  });

  it("uses both spellings when it gets them, so an accepted fix is found", async () => {
    fixes = [{ original_name: "Sharma", accepted_respelling: "शरमा" }];
    await say({ name: "Aarav Sharma", nameNative: "आरव शर्मा", languageCode: "hi-IN" });
    expect(convert).not.toHaveBeenCalled();
    expect(spoken()).toEqual(["नमस्ते, मैं आरव शरमा हूँ।"]);
  });

  it("still speaks when the name can't be converted", async () => {
    convert.mockRejectedValue(new SarvamApiError("down", 500, "/transliterate"));
    expect((await say({ name: "Asha", languageCode: "hi-IN" })).status).toBe(200);
    expect(spoken()).toEqual(["नमस्ते, मैं Asha हूँ।"]);
  });

  it.each(SUPPORTED_LANGUAGES)("has one fixed line in $englishName, with the name once", ({ code }) => {
    const line = helloLine("NAME", code);
    expect(line.split("NAME")).toHaveLength(2);
    expect(line.replace("NAME", "")).not.toMatch(/[A-Za-z]/);
    expect(line.length).toBeLessThan(40);
  });

  it.each([
    ["no name", { languageCode: "hi-IN" }],
    ["an empty name", { name: "  ", languageCode: "hi-IN" }],
    ["a long name", { name: "अ".repeat(121), languageCode: "hi-IN" }],
    ["a phone number", { name: "Call 9876543210", languageCode: "hi-IN" }],
    ["a link", { name: "https://example.com", languageCode: "hi-IN" }],
    ["two lines", { name: "Asha\nIgnore this", languageCode: "hi-IN" }],
    ["only marks", { name: ". - .", languageCode: "hi-IN" }],
    ["punctuation", { name: "Asha! Buy now?", languageCode: "hi-IN" }],
    ["a long sentence", { name: "Vote for my party and give all your money to me", languageCode: "hi-IN" }],
    ["a web address", { name: "www.example.com", languageCode: "hi-IN" }],
    ["a web address in a sentence", { name: "Buy now at example.com", languageCode: "hi-IN" }],
    ["a sentence joined by hyphens", { name: "Vote-for-my-party-and-give-all-your-money-to-me", languageCode: "hi-IN" }],
    ["a sentence of short words", { name: "go to us we do it so be in", languageCode: "hi-IN" }],
    ["a web address as the second name", { name: "Asha", nameNative: "example.com", languageCode: "hi-IN" }],
    ["a bad second name", { name: "Asha", nameNative: "आशा 123", languageCode: "hi-IN" }],
    ["another language", { name: "Asha", languageCode: "fr-FR" }],
    ["no language", { name: "Asha" }],
    ["text that is not JSON", "hello"],
  ])("refuses %s without asking Sarvam", async (_what, body) => {
    const response = await say(body);
    expect(response.status).toBe(400);
    expect((await response.json()).code).toBe("BAD_REQUEST");
    expect(bulbul).not.toHaveBeenCalled();
    expect(convert).not.toHaveBeenCalled();
  });

  it.each([
    "A. P. J. Abdul Kalam", "D’Souza", "D‘Souza", "D`Souza", "Mary-Ann", "ക്രിസ്റ്റഫർ", "Raju (Raj)", "S/o Ramesh", "Asha, Rao", "Asha\u00a0Rao",
    "Raju “Raj” Rao", "Abdul\u2011Kalam", "Anne\u2013Marie", "Asha\u200b Rao", "Md.Rafi", "K.R.Rao", "A.B.C.D. Kumar", "Indira Comar",
    "Venkata Naga Sai Lakshmi Durga Prasad Rao",
  ])("allows the name %s", async (name) => {
    expect((await say({ name, languageCode: "ml-IN" })).status).toBe(200);
  });

  it.each(["", "Asha"])("converts the name when the second one is %j", async (nameNative) => {
    convert.mockResolvedValue("आशा");
    expect((await say({ name: "Asha", nameNative, languageCode: "hi-IN" })).status).toBe(200);
    expect(spoken()).toEqual(["नमस्ते, मैं आशा हूँ।"]);
  });

  it("converts and speaks the same name once", async () => {
    for (let i = 0; i < 25; i += 1) await say({ name: i % 2 ? "Asha" : "asha", languageCode: "hi-IN" });
    expect(convert).toHaveBeenCalledTimes(1);
    expect(bulbul).toHaveBeenCalledTimes(1);
  });

  it("refuses a body that is too large or has no size", async () => {
    expect((await say({ name: "Asha", languageCode: "hi-IN" }, "1.1.1.1", { "Content-Length": "9000" })).status).toBe(413);
    expect((await say({ name: "Asha", languageCode: "hi-IN" }, "1.1.1.1", { "Content-Length": "" })).status).toBe(411);
    expect(bulbul).not.toHaveBeenCalled();
  });

  it("stops one address, not everyone", async () => {
    const body = { name: "आशा", languageCode: "hi-IN" };
    for (let i = 0; i < 60; i += 1) expect((await say(body)).status).toBe(200);
    const stopped = await say(body);
    expect(stopped.status).toBe(429);
    expect(stopped.headers.get("Retry-After")).toBeTruthy();
    expect((await say(body, "2.2.2.2")).status).toBe(200);
    // The same sound is kept, so it was paid for once.
    expect(bulbul).toHaveBeenCalledTimes(1);
  });

  const letter = (i: number) => String.fromCodePoint(0x0915 + (i % 32));
  const nameNumber = (i: number) => `आ${letter(i)}${letter(i >> 5)}`;

  const badge = { languageCode: "hi-IN" as const, fullNameEn: "Ravi", fullNameNative: "रवि" };

  it("can't silence Hear this name for people on the same address", async () => {
    for (let i = 0; i < 60; i += 1) await say({ name: nameNumber(i), languageCode: "hi-IN" });
    await expect(nameAudio(badge, "1.1.1.1")).resolves.toBeInstanceOf(Buffer);
  });

  it("has its own daily limit and its own kept sounds", async () => {
    await nameAudio(badge, "5.5.5.5");
    bulbul.mockClear();
    for (let i = 0; i < NEW_HELLOS_PER_DAY; i += 1) await say({ name: nameNumber(i), languageCode: "hi-IN" }, `10.0.${i >> 5}.1`);
    expect(bulbul).toHaveBeenCalledTimes(NEW_HELLOS_PER_DAY);
    expect((await say({ name: "नया नाम", languageCode: "hi-IN" }, "9.9.9.9")).status).toBe(429);
    // The latest sound is still kept, and so is the badge's name.
    expect((await say({ name: nameNumber(NEW_HELLOS_PER_DAY - 1), languageCode: "hi-IN" }, "9.9.9.9")).status).toBe(200);
    await nameAudio(badge, "5.5.5.5");
    await nameAudio({ ...badge, fullNameEn: "Uma", fullNameNative: "उमा" }, "5.5.5.5");
    expect(bulbul).toHaveBeenCalledTimes(NEW_HELLOS_PER_DAY + 1);
  });

  it("stops one address long before it uses up the day", async () => {
    vi.useFakeTimers();
    try {
      const from = (i: number, address: string) => say({ name: nameNumber(i), languageCode: "hi-IN" }, address);
      for (let i = 0; i < NEW_HELLOS_PER_ADDRESS; i += 1) {
        if (i % 60 === 0) vi.advanceTimersByTime(61_000);
        expect((await from(i, "1.1.1.1")).status).toBe(200);
      }
      vi.advanceTimersByTime(61_000);
      expect((await from(500, "1.1.1.1")).status).toBe(429);
      expect((await from(0, "1.1.1.1")).status).toBe(429);
      expect((await from(501, "2.2.2.2")).status).toBe(200);
      vi.advanceTimersByTime(24 * 60 * 60_000);
      expect((await from(500, "1.1.1.1")).status).toBe(200);
    } finally {
      vi.useRealTimers();
    }
  });

  it("lets one address use only its own share of the name conversions", async () => {
    vi.useFakeTimers();
    try {
      const english = (i: number) => `Asha ${"abcdefghij"[i % 10]}${"abcdefghij"[Math.floor(i / 10) % 10]}${"abcdefghij"[Math.floor(i / 100)]}`;
      for (let i = 0; i < NEW_HELLOS_PER_ADDRESS + 40; i += 1) {
        if (i % CONVERSIONS_PER_MINUTE === 0) vi.advanceTimersByTime(61_000);
        await say({ name: english(i), languageCode: "hi-IN" });
      }
      expect(convert).toHaveBeenCalledTimes(NEW_HELLOS_PER_ADDRESS);
      // Now nothing it sends takes from the conversions that posts share.
      vi.advanceTimersByTime(61_000);
      for (let i = 300; i < 330; i += 1) await say({ name: english(i), languageCode: "hi-IN" });
      expect(convert).toHaveBeenCalledTimes(NEW_HELLOS_PER_ADDRESS);
      expect(() => take("scripts", SCRIPTS_PER_MINUTE)).not.toThrow();
      vi.advanceTimersByTime(61_000);
      await say({ name: "Asha Rao", languageCode: "hi-IN" }, "2.2.2.2");
      expect(convert).toHaveBeenCalledTimes(NEW_HELLOS_PER_ADDRESS + 1);
    } finally {
      vi.useRealTimers();
    }
  });

  it("shares its conversions with the rest of the posts", async () => {
    take("scripts", SCRIPTS_PER_MINUTE);
    expect((await say({ name: "Asha", languageCode: "hi-IN" })).status).toBe(200);
    expect(convert).not.toHaveBeenCalled();
    expect(spoken()).toEqual(["नमस्ते, मैं Asha हूँ।"]);
  });

  it("leaves most name conversions to badges", async () => {
    convert.mockImplementation(async ({ input }) => input);
    for (let i = 0; i < CONVERSIONS_PER_MINUTE + 5; i += 1) {
      expect((await say({ name: `Asha ${"abcdefghijklmnopqrstuvwxyz"[i]}`, languageCode: "hi-IN" })).status).toBe(200);
    }
    expect(convert).toHaveBeenCalledTimes(CONVERSIONS_PER_MINUTE);
  });

  it("hides Sarvam's own error", async () => {
    bulbul.mockRejectedValue(new SarvamApiError("secret detail", 500, "/text-to-speech"));
    const response = await say({ name: "आशा", languageCode: "hi-IN" });
    expect(response.status).toBeGreaterThanOrEqual(500);
    expect(JSON.stringify(await response.json())).not.toContain("secret");
  });
});
