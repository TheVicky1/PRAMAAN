import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/sarvam", () => ({
  transcribeSpeech: vi.fn(),
  structureFieldsFromSpeech: vi.fn(),
  transliterateName: vi.fn(),
  translateText: vi.fn(),
  synthesizeSpeech: vi.fn(),
  chatComplete: vi.fn(),
}));
vi.mock("@/lib/db/pool", () => ({ dbQuery: vi.fn() }));

import { POST as readBack } from "@/app/api/read-back/route";
import { POST as voiceCorrect } from "@/app/api/voice-correct/route";
import { POST as voiceIntake } from "@/app/api/voice-intake/route";
import { dbQuery } from "@/lib/db/pool";
import { newDraft, readDraft, signDraft, signReadBack } from "@/lib/intake/draft-token";
import { resetRateLimits } from "@/lib/intake/guards";
import { resetTranslationCache } from "@/lib/intake/voice-pipeline";
import * as sarvam from "@/lib/sarvam";
import { SarvamApiError } from "@/lib/sarvam/client";
import type { VoiceCorrectResponse, VoiceIntakeResponse } from "@/types/pramaan";

const EVENT_ID = "11111111-1111-4111-8111-111111111111";
const s = vi.mocked(sarvam);

function form(parts: Record<string, string>): Request {
  const body = new FormData();
  body.append("audio", new File([new Uint8Array(2048)], "clip.webm", { type: "audio/webm" }));
  for (const [key, value] of Object.entries({ eventId: EVENT_ID, languageCode: "hi-IN", audioLater: "1", ...parts })) body.append(key, value);
  return new Request("http://localhost:3000/api/x", { method: "POST", body, headers: { "content-length": "4096" } });
}
const ask = (token: unknown) => {
  const body = JSON.stringify({ token });
  return readBack(new Request("http://localhost:3000/api/read-back", { method: "POST", body, headers: { "content-length": String(body.length) } }));
};
const speakNow = (text: string) => signReadBack({ text, languageCode: "hi-IN" });

beforeEach(() => {
  vi.resetAllMocks();
  resetRateLimits();
  resetTranslationCache();
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.mocked(dbQuery).mockImplementation((async (sql: string) => ({
    rows: sql.includes("pronunciation_fixes")
      ? [{ original_name: "Aarav", accepted_respelling: "आ-रव" }]
      : [{ name: "Fest", hashtag: null, social_handles: null, theme_config: { fields: ["name", "college"] } }],
  })) as unknown as typeof dbQuery);
  s.transcribeSpeech.mockResolvedValue({ transcript: "mera naam Aarav Sharma hai", languageCodeUsed: "hi-IN" });
  s.structureFieldsFromSpeech.mockResolvedValue({ fullNameEn: "Aarav Sharma", fields: { college: "IIT Delhi" }, missingFields: [], followUpQuestion: null });
  s.transliterateName.mockResolvedValue("आरव शर्मा");
  s.translateText.mockImplementation(async ({ input }) => `HI<${input}>`);
  s.synthesizeSpeech.mockResolvedValue({ audioBase64: "QUJD", languageCodeUsed: "hi-IN", truncated: false });
  s.chatComplete.mockResolvedValue("{}");
});

describe("a badge whose sound comes later", () => {
  it("sends the badge without waiting for the voice, then speaks the same words", async () => {
    const badge = (await (await voiceIntake(form({}))).json()) as VoiceIntakeResponse;
    expect(s.synthesizeSpeech).not.toHaveBeenCalled();
    expect(badge.readBackAudioBase64).toBeNull();
    expect(badge.readBackText).toContain("आरव शर्मा");

    const sound = await ask(badge.readBackToken);
    expect(await sound.json()).toEqual({ audioBase64: "QUJD" });
    const [{ text, languageCode }] = s.synthesizeSpeech.mock.calls[0];
    expect(languageCode).toBe("hi-IN");
    // The voice gets the owner's respelling, as it does when the sound is made at once.
    expect(text).toBe(badge.readBackText.replace("आरव", "आ-रव"));
  });

  it("does the same for a correction it did not understand", async () => {
    const cardDraft = { languageCode: "hi-IN" as const, fullNameEn: "Aarav Sharma", fullNameNative: "आरव शर्मा", fields: {} };
    const draftToken = signDraft(newDraft({ eventId: EVENT_ID, source: "voice", draft: cardDraft }));
    const reply = (await (await voiceCorrect(form({ draftToken }))).json()) as VoiceCorrectResponse;
    expect(s.synthesizeSpeech).not.toHaveBeenCalled();
    await ask(reply.readBackToken);
    expect(s.synthesizeSpeech.mock.calls[0][0].text).toBe(reply.readBackText);
  });
});

describe("POST /api/read-back", () => {
  it("speaks nothing the server did not sign", async () => {
    const [payload, signature] = speakNow("नमस्ते").split(".");
    const other = Buffer.from(JSON.stringify({ text: "Anything", languageCode: "hi-IN", exp: 9_999_999_999 })).toString("base64url");
    const badge = signDraft(newDraft({ eventId: EVENT_ID, source: "voice", draft: { languageCode: "hi-IN", fullNameEn: "A", fullNameNative: "A", fields: {} } }));
    const old = signReadBack({ text: "नमस्ते", languageCode: "hi-IN" }, Date.now() - 3 * 60 * 60_000);
    for (const token of [`${other}.${signature}`, payload, badge, old, "", 5, undefined]) {
      expect((await ask(token)).status, String(token)).toBe(400);
    }
    expect(s.synthesizeSpeech).not.toHaveBeenCalled();
    // And a read-back cannot be saved as a badge.
    expect(readDraft(speakNow("नमस्ते"))).toBeNull();
  });

  it("accepts the longest read-back", async () => {
    expect((await ask(speakNow("म".repeat(2400)))).status).toBe(200);
  });

  it("reports a busy voice and limits repeats", async () => {
    s.synthesizeSpeech.mockRejectedValueOnce(new SarvamApiError("busy", 429, "/text-to-speech"));
    expect((await ask(speakNow("नमस्ते"))).status).toBe(503);
    for (let i = 0; i < 59; i++) await ask(speakNow("नमस्ते"));
    expect((await ask(speakNow("नमस्ते"))).status).toBe(429);
  });

  it("has one daily limit for everyone, which bad tokens do not use up", async () => {
    const from = (token: string, i: number) => {
      const body = JSON.stringify({ token });
      const headers = { "content-length": String(body.length), "x-forwarded-for": `10.0.${i >> 8}.${i & 255}` };
      return readBack(new Request("http://localhost:3000/api/read-back", { method: "POST", body, headers }));
    };
    for (let i = 0; i < 50; i++) await from("bad", i);
    const token = speakNow("नमस्ते");
    for (let i = 0; i < 3000; i++) expect((await from(token, i)).status).toBe(200);
    expect((await from(token, 3001)).status).toBe(429);
  });
});
