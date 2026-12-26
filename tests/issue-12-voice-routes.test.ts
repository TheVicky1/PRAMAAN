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

import { POST as voiceCorrect } from "@/app/api/voice-correct/route";
import { POST as voiceIntake } from "@/app/api/voice-intake/route";
import { dbQuery } from "@/lib/db/pool";
import { MAX_UPLOAD_BYTES, resetRateLimits } from "@/lib/intake/guards";
import * as sarvam from "@/lib/sarvam";
import { SarvamApiError } from "@/lib/sarvam/client";
import type { VoiceCorrectResponse, VoiceIntakeResponse } from "@/types/pramaan";

const EVENT_ID = "11111111-1111-4111-8111-111111111111";
const s = vi.mocked(sarvam);
const db = vi.mocked(dbQuery);

let eventRows: unknown[];
let fixRows: unknown[];

function audio(type = "audio/webm;codecs=opus", bytes = 2048): File {
  return new File([new Uint8Array(bytes)], "clip.webm", { type });
}

function post(path: string, parts: Record<string, string | Blob>, ip = "203.0.113.5"): Request {
  const form = new FormData();
  for (const [key, value] of Object.entries(parts)) form.append(key, value);
  return new Request(`http://localhost:3000/api/${path}`, {
    method: "POST",
    body: form,
    headers: { "x-forwarded-for": ip },
  });
}

const intakeParts = (over: Record<string, string | Blob> = {}) => ({
  audio: audio(),
  eventId: EVENT_ID,
  languageCode: "hi-IN",
  ...over,
});

const draft = {
  languageCode: "hi-IN",
  fullNameEn: "Aarav Sharma",
  fullNameNative: "आरव शर्मा",
  fields: { college: "IIT Delhi", role: "Mentor" },
};

const correctParts = (over: Record<string, string | Blob> = {}) => ({
  ...intakeParts(),
  cardDraft: JSON.stringify(draft),
  ...over,
});

beforeEach(() => {
  vi.resetAllMocks();
  resetRateLimits();
  vi.spyOn(console, "error").mockImplementation(() => {});
  eventRows = [
    {
      name: "Sarvam Hackathon",
      hashtag: "#SarvamHack",
      social_handles: "@sarvam",
      theme_config: { fields: ["name", "college", "role"] },
    },
  ];
  fixRows = [];
  db.mockImplementation((async (sql: string) => ({
    rows: sql.includes("pronunciation_fixes") ? fixRows : eventRows,
  })) as unknown as typeof dbQuery);
  s.transcribeSpeech.mockResolvedValue({ transcript: "mera naam Aarav Sharma hai", languageCodeUsed: "hi-IN" });
  s.structureFieldsFromSpeech.mockResolvedValue({
    fullNameEn: "Aarav Sharma",
    fields: { college: "IIT Delhi", role: "Mentor" },
    missingFields: [],
    followUpQuestion: null,
  });
  s.transliterateName.mockResolvedValue("आरव शर्मा");
  s.translateText.mockImplementation(async ({ input }) => `HI<${input}>`);
  s.synthesizeSpeech.mockResolvedValue({ audioBase64: "QUJD", languageCodeUsed: "hi-IN", truncated: false });
  s.chatComplete.mockResolvedValue("Proud to mentor at the hackathon!");
});

describe("POST /api/voice-intake", () => {
  it("returns the full VoiceIntakeResponse on the happy path", async () => {
    const res = await voiceIntake(post("voice-intake", intakeParts()));
    expect(res.status).toBe(200);
    const body = (await res.json()) as VoiceIntakeResponse;

    expect(body.cardDraft).toEqual(draft);
    expect(body.transcript).toBe("mera naam Aarav Sharma hai");
    expect(body.missingFields).toEqual([]);
    expect(body.followUpQuestion).toBeNull();
    expect(body.readBackAudioBase64).toBe("QUJD");
    expect(body.readBackText).toContain("आरव शर्मा.");
    expect(body.socialCaptionEn).toBe("Proud to mentor at the hackathon! #SarvamHack @sarvam");
    expect(body.socialCaptionNative).toBe("HI<Proud to mentor at the hackathon!> #SarvamHack @sarvam");

    expect(s.transcribeSpeech).toHaveBeenCalledWith(
      expect.objectContaining({ languageCode: "hi-IN", mode: "codemix", mimeType: "audio/webm;codecs=opus" })
    );
    expect(s.structureFieldsFromSpeech).toHaveBeenCalledWith(
      expect.objectContaining({ requiredFields: ["name", "college", "role"], languageName: "Hindi" })
    );
    expect(s.transliterateName).toHaveBeenCalledWith({
      input: "Aarav Sharma",
      sourceLanguageCode: "en-IN",
      targetLanguageCode: "hi-IN",
    });
    // The name is never sent for translation.
    for (const [arg] of s.translateText.mock.calls) {
      expect(arg.input).not.toMatch(/Aarav|आरव/);
    }
    const tts = s.synthesizeSpeech.mock.calls[0][0];
    expect(tts.speaker).toBe("aparna_hi_customer");
    expect(tts.text.length).toBeLessThan(2500);
  });

  it("uses an accepted respelling for TTS only", async () => {
    fixRows = [{ original_name: "AARAV SHARMA", accepted_respelling: "आ-रव शर-मा" }];
    const res = await voiceIntake(post("voice-intake", intakeParts()));
    const body = (await res.json()) as VoiceIntakeResponse;

    expect(s.synthesizeSpeech.mock.calls[0][0].text).toContain("आ-रव शर-मा");
    expect(body.readBackText).not.toContain("आ-रव");
    expect(body.cardDraft.fullNameNative).toBe("आरव शर्मा");
    const fixCall = db.mock.calls.find(([sql]) => sql.includes("pronunciation_fixes"));
    expect(fixCall?.[0]).toContain("lower(original_name)");
    expect(fixCall?.[1]).toEqual([expect.arrayContaining(["aarav sharma", "आरव शर्मा"]), "hi-IN"]);
  });

  it("rejects an oversize file with 413 before calling Sarvam", async () => {
    const res = await voiceIntake(
      post("voice-intake", intakeParts({ audio: audio("audio/wav", MAX_UPLOAD_BYTES + 1) }))
    );
    expect(res.status).toBe(413);
    expect(s.transcribeSpeech).not.toHaveBeenCalled();

    const declared = new Request("http://localhost:3000/api/voice-intake", {
      method: "POST",
      headers: { "content-length": String(50 * 1024 * 1024) },
    });
    expect((await voiceIntake(declared)).status).toBe(413);
  });

  it("rejects a non-audio type with 415", async () => {
    const res = await voiceIntake(post("voice-intake", intakeParts({ audio: audio("application/pdf") })));
    expect(res.status).toBe(415);
  });

  it("accepts wav, mp3, ogg and m4a uploads", async () => {
    for (const type of ["audio/wav", "audio/mpeg", "audio/ogg", "audio/mp4", "audio/x-m4a"]) {
      resetRateLimits();
      const res = await voiceIntake(post("voice-intake", intakeParts({ audio: audio(type) })));
      expect(res.status).toBe(200);
    }
  });

  it("returns 400 for a bad language, a bad event id, a missing file and a non-form body", async () => {
    const badLang = await voiceIntake(post("voice-intake", intakeParts({ languageCode: "or-IN" })));
    expect(badLang.status).toBe(400);
    expect((await badLang.json()).code).toBe("BAD_LANGUAGE");

    const badEvent = await voiceIntake(post("voice-intake", intakeParts({ eventId: "42" })));
    expect((await badEvent.json()).code).toBe("BAD_EVENT_ID");

    const noAudio = await voiceIntake(post("voice-intake", { eventId: EVENT_ID, languageCode: "hi-IN" }));
    expect((await noAudio.json()).code).toBe("AUDIO_REQUIRED");

    const json = new Request("http://localhost:3000/api/voice-intake", { method: "POST", body: "{}" });
    expect((await voiceIntake(json)).status).toBe(400);
    expect(db).not.toHaveBeenCalled();
  });

  it("returns 404 for an unknown event", async () => {
    eventRows = [];
    const res = await voiceIntake(post("voice-intake", intakeParts()));
    expect(res.status).toBe(404);
    expect(s.transcribeSpeech).not.toHaveBeenCalled();
  });

  it("rate limits per IP and event with Retry-After", async () => {
    for (let i = 0; i < 6; i++) {
      expect((await voiceIntake(post("voice-intake", intakeParts()))).status).toBe(200);
    }
    const blocked = await voiceIntake(post("voice-intake", intakeParts()));
    expect(blocked.status).toBe(429);
    expect(Number(blocked.headers.get("Retry-After"))).toBeGreaterThan(0);

    const otherIp = await voiceIntake(post("voice-intake", intakeParts(), "198.51.100.9"));
    expect(otherIp.status).toBe(200);
  });

  it("maps a Saaras failure to 502 and a timeout to 504 without leaking details", async () => {
    s.transcribeSpeech.mockRejectedValueOnce(new SarvamApiError("boom", 500, "/speech-to-text", "secret body"));
    const failed = await voiceIntake(post("voice-intake", intakeParts()));
    expect(failed.status).toBe(502);
    expect(JSON.stringify(await failed.json())).not.toContain("secret");

    s.transcribeSpeech.mockRejectedValueOnce(new SarvamApiError("aborted", 504, "/speech-to-text"));
    expect((await voiceIntake(post("voice-intake", intakeParts()))).status).toBe(504);
  });

  it("returns 422 when the transcript is empty", async () => {
    s.transcribeSpeech.mockResolvedValue({ transcript: "  ", languageCodeUsed: "hi-IN" });
    const res = await voiceIntake(post("voice-intake", intakeParts()));
    expect(res.status).toBe(422);
    expect((await res.json()).code).toBe("EMPTY_TRANSCRIPT");
    expect(s.structureFieldsFromSpeech).not.toHaveBeenCalled();
  });

  it("still returns 200 with null audio when TTS fails or returns nothing", async () => {
    s.synthesizeSpeech.mockRejectedValueOnce(new SarvamApiError("bad speaker", 400, "/text-to-speech"));
    const failed = await voiceIntake(post("voice-intake", intakeParts()));
    expect(failed.status).toBe(200);
    const body = (await failed.json()) as VoiceIntakeResponse;
    expect(body.readBackAudioBase64).toBeNull();
    expect(body.readBackText).toContain("आरव शर्मा");

    s.synthesizeSpeech.mockResolvedValueOnce({ audioBase64: "", languageCodeUsed: "hi-IN", truncated: false });
    const empty = await voiceIntake(post("voice-intake", intakeParts()));
    expect(((await empty.json()) as VoiceIntakeResponse).readBackAudioBase64).toBeNull();
  });

  it("passes od-IN to every wrapper on the Odia path", async () => {
    s.transliterateName.mockResolvedValue("ଆରବ ଶର୍ମା");
    const res = await voiceIntake(post("voice-intake", intakeParts({ languageCode: "od-IN" })));
    expect(res.status).toBe(200);
    expect(s.transcribeSpeech.mock.calls[0][0].languageCode).toBe("od-IN");
    expect(s.transliterateName.mock.calls[0][0].targetLanguageCode).toBe("od-IN");
    expect(s.translateText.mock.calls[0][0].targetLanguageCode).toBe("od-IN");
    expect(s.synthesizeSpeech.mock.calls[0][0]).toMatchObject({
      languageCode: "od-IN",
      speaker: "ipsita_or_customer",
    });
    expect(((await res.json()) as VoiceIntakeResponse).cardDraft.languageCode).toBe("od-IN");
  });

  it("reports missing fields with the model's follow-up question", async () => {
    s.structureFieldsFromSpeech.mockResolvedValue({
      fullNameEn: "Aarav Sharma",
      fields: { college: "IIT Delhi", hobby: "chess" },
      missingFields: [],
      followUpQuestion: "आपकी भूमिका क्या है?",
    });
    const body = (await (await voiceIntake(post("voice-intake", intakeParts()))).json()) as VoiceIntakeResponse;
    expect(body.missingFields).toEqual(["role"]);
    expect(body.followUpQuestion).toBe("आपकी भूमिका क्या है?");
    expect(body.cardDraft.fields).toEqual({ college: "IIT Delhi" });
    expect(body.readBackText.endsWith("आपकी भूमिका क्या है?")).toBe(true);
  });

  it("handles malformed model JSON: everything missing, no name, no transliteration", async () => {
    s.structureFieldsFromSpeech.mockResolvedValue({
      fullNameEn: "",
      fields: {},
      missingFields: ["name", "college", "role"],
      followUpQuestion: null,
    });
    const res = await voiceIntake(post("voice-intake", intakeParts()));
    expect(res.status).toBe(200);
    const body = (await res.json()) as VoiceIntakeResponse;
    expect(body.missingFields).toEqual(["name", "college", "role"]);
    expect(body.followUpQuestion).toBe("HI<Please tell me your name, college, role.>");
    expect(body.readBackText).toBe(body.followUpQuestion);
    expect(body.cardDraft.fullNameNative).toBe("");
    expect(s.transliterateName).not.toHaveBeenCalled();
  });

  it("falls back to fixed text when captions or translation fail", async () => {
    s.chatComplete.mockRejectedValue(new SarvamApiError("down", 503, "/v2/chat/completions"));
    s.translateText.mockRejectedValue(new SarvamApiError("down", 503, "/translate"));
    const res = await voiceIntake(post("voice-intake", intakeParts()));
    expect(res.status).toBe(200);
    const body = (await res.json()) as VoiceIntakeResponse;
    expect(body.socialCaptionEn).toBe("I just got my verified Sarvam Hackathon card on PRAMAAN. #SarvamHack @sarvam");
    expect(body.socialCaptionNative).toBe(body.socialCaptionEn);
    expect(body.readBackText).toBe(
      "Please listen and check your card. Name: आरव शर्मा. college: IIT Delhi. role: Mentor. If anything is wrong, say the correction."
    );
  });
});

describe("POST /api/voice-correct", () => {
  it("changes only the named field and does not transliterate again", async () => {
    s.transcribeSpeech.mockResolvedValue({ transcript: "role Judge hai", languageCodeUsed: "hi-IN" });
    s.chatComplete.mockResolvedValue('{"updates": {"role": "Judge", "status": "valid"}}');
    const res = await voiceCorrect(post("voice-correct", correctParts()));
    expect(res.status).toBe(200);
    const body = (await res.json()) as VoiceCorrectResponse;

    expect(body.updatedDraft).toEqual({ ...draft, fields: { college: "IIT Delhi", role: "Judge" } });
    expect(body.transcript).toBe("role Judge hai");
    expect(body.readBackAudioBase64).toBe("QUJD");
    expect(body.readBackText).toContain("आरव शर्मा.");
    expect(s.transliterateName).not.toHaveBeenCalled();
    expect(s.chatComplete.mock.calls[0][0].messages[0].content).toContain("fullNameEn, college, role");
  });

  it("transliterates again when the name changes", async () => {
    s.chatComplete.mockResolvedValue('{"updates": {"fullNameEn": "Arav Sharma"}}');
    s.transliterateName.mockResolvedValue("अरव शर्मा");
    const body = (await (await voiceCorrect(post("voice-correct", correctParts()))).json()) as VoiceCorrectResponse;
    expect(body.updatedDraft.fullNameEn).toBe("Arav Sharma");
    expect(body.updatedDraft.fullNameNative).toBe("अरव शर्मा");
    expect(body.updatedDraft.fields).toEqual(draft.fields);
    expect(s.transliterateName).toHaveBeenCalledTimes(1);
  });

  it("returns the draft unchanged and asks to repeat when the model output is unusable", async () => {
    for (const raw of ["I think the role changed", '{"updates": {"status": "valid"}}', '{"updates": {}}']) {
      resetRateLimits();
      s.chatComplete.mockResolvedValue(raw);
      const res = await voiceCorrect(post("voice-correct", correctParts()));
      expect(res.status).toBe(200);
      const body = (await res.json()) as VoiceCorrectResponse;
      expect(body.updatedDraft).toEqual(draft);
      expect(body.readBackText).toBe("HI<Sorry, I could not understand the correction. Please say it once more.>");
      expect(body.readBackAudioBase64).toBe("QUJD");
    }
    expect(s.transliterateName).not.toHaveBeenCalled();
  });

  it("validates cardDraft and the language pair", async () => {
    const notJson = await voiceCorrect(post("voice-correct", correctParts({ cardDraft: "{oops" })));
    expect(notJson.status).toBe(400);

    const badShape = await voiceCorrect(
      post("voice-correct", correctParts({ cardDraft: JSON.stringify({ ...draft, fields: { a: 1 } }) }))
    );
    expect((await badShape.json()).code).toBe("BAD_CARD_DRAFT");

    const missing = await voiceCorrect(post("voice-correct", intakeParts()));
    expect(missing.status).toBe(400);

    const mismatch = await voiceCorrect(post("voice-correct", correctParts({ languageCode: "ta-IN" })));
    expect((await mismatch.json()).code).toBe("LANGUAGE_MISMATCH");
    expect(s.transcribeSpeech).not.toHaveBeenCalled();
  });

  it("shares the guards and failure mapping with intake", async () => {
    const big = await voiceCorrect(
      post("voice-correct", correctParts({ audio: audio("audio/wav", MAX_UPLOAD_BYTES + 1) }))
    );
    expect(big.status).toBe(413);
    const pdf = await voiceCorrect(post("voice-correct", correctParts({ audio: audio("image/png") })));
    expect(pdf.status).toBe(415);

    eventRows = [];
    expect((await voiceCorrect(post("voice-correct", correctParts()))).status).toBe(404);
    eventRows = [{ name: "E", hashtag: null, social_handles: null, theme_config: {} }];

    s.transcribeSpeech.mockResolvedValueOnce({ transcript: "", languageCodeUsed: "hi-IN" });
    expect((await voiceCorrect(post("voice-correct", correctParts()))).status).toBe(422);

    s.chatComplete.mockRejectedValueOnce(new SarvamApiError("down", 500, "/v2/chat/completions"));
    expect((await voiceCorrect(post("voice-correct", correctParts()))).status).toBe(502);

    db.mockRejectedValueOnce(new Error("connection refused"));
    expect((await voiceCorrect(post("voice-correct", correctParts()))).status).toBe(500);
  });

  it("rate limits corrections separately from intake", async () => {
    s.chatComplete.mockResolvedValue('{"updates": {"role": "Judge"}}');
    for (let i = 0; i < 12; i++) {
      expect((await voiceCorrect(post("voice-correct", correctParts()))).status).toBe(200);
    }
    expect((await voiceCorrect(post("voice-correct", correctParts()))).status).toBe(429);
    expect((await voiceIntake(post("voice-intake", intakeParts()))).status).toBe(200);
  });
});
