import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  BULBUL_MAX_CHARS,
  SarvamApiError,
  chatComplete,
  classifyPrismBand,
  extractDocument,
  getSarvamApiKey,
  structureFieldsFromSpeech,
  synthesizeSpeech,
  transcribeSpeech,
  translateText,
  transliterateName,
  verifyMatchWithPrism,
} from "@/lib/sarvam";

describe("Sarvam SDK wrappers", () => {
  const originalKey = process.env.SARVAM_API_KEY;

  beforeEach(() => {
    process.env.SARVAM_API_KEY = "test-sarvam-key";
  });

  afterEach(() => {
    if (originalKey === undefined) {
      delete process.env.SARVAM_API_KEY;
    } else {
      process.env.SARVAM_API_KEY = originalKey;
    }
    vi.restoreAllMocks();
  });

  it("throws SarvamApiError when SARVAM_API_KEY is missing", () => {
    delete process.env.SARVAM_API_KEY;
    expect(() => getSarvamApiKey()).toThrow(SarvamApiError);
  });

  it("maps Odia od-IN -> or-IN in Saaras transcribeSpeech", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({ transcript: "ମୋ ନାଁ ଅମିତ", language_code: "or-IN" }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    const result = await transcribeSpeech({
      audioBuffer: Buffer.from("fake-audio"),
      filename: "intro.webm",
      mimeType: "audio/webm",
      languageCode: "od-IN",
    });

    expect(result.transcript).toBe("ମୋ ନାଁ ଅମିତ");
    expect(result.languageCodeUsed).toBe("or-IN");
    const [, init] = fetchMock.mock.calls[0];
    const body = init?.body as FormData;
    expect(body.get("language_code")).toBe("or-IN");
    expect(body.get("model")).toBe("saaras:v4");
    expect(body.get("mode")).toBe("codemix");
  });

  it("extracts document fields via Document AI", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          extracted_text: "Admission Letter: Priya Nair",
          fields: { name: "Priya Nair", roll_no: 1024 },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    const result = await extractDocument({
      fileBuffer: Buffer.from("fake-img"),
      filename: "letter.png",
      mimeType: "image/png",
    });

    expect(result.extractedText).toBe("Admission Letter: Priya Nair");
    expect(result.fields).toEqual({ name: "Priya Nair", roll_no: "1024" });
  });

  it("defaults Sarvam 105B reasoning_effort to none and parses structured JSON", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  fullNameEn: "Rohan Verma",
                  fields: { college: "NIT Trichy" },
                  missingFields: ["role"],
                  followUpQuestion: "आपकी भूमिका क्या है?",
                }),
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    const structured = await structureFieldsFromSpeech({
      transcript: "Mera naam Rohan Verma hai, NIT Trichy se.",
      requiredFields: ["college", "role"],
      languageName: "Hindi",
    });

    expect(structured.fullNameEn).toBe("Rohan Verma");
    expect(structured.missingFields).toEqual(["role"]);
    const payload = JSON.parse(String(fetchMock.mock.calls[0][1]?.body));
    expect(payload.model).toBe("sarvam-105b");
    expect(payload.reasoning_effort).toBe("none");
  });

  it("calls Mayura translate and transliterate with native language codes", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ translated_text: "स्वागत है" }), { status: 200 })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ transliterated_text: "ଅମିତ" }), { status: 200 })
      );

    const translated = await translateText({
      input: "Welcome",
      sourceLanguageCode: "en-IN",
      targetLanguageCode: "hi-IN",
    });
    expect(translated).toBe("स्वागत है");

    const transliterated = await transliterateName({
      input: "Amit",
      sourceLanguageCode: "en-IN",
      targetLanguageCode: "od-IN",
    });
    expect(transliterated).toBe("ଅମିତ");
    const secondPayload = JSON.parse(String(fetchMock.mock.calls[1][1]?.body));
    expect(secondPayload.target_language_code).toBe("od-IN");
  });

  it("classifies Prism 3-band confidence accurately", async () => {
    expect(classifyPrismBand(true, 0.92)).toBe("auto_match");
    expect(classifyPrismBand(true, 0.58)).toBe("needs_review");
    expect(classifyPrismBand(false, 0.15)).toBe("mismatch");

    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({ answer: true, probability: 0.62, reason: "Spelling variant" }),
        { status: 200 }
      )
    );
    const res = await verifyMatchWithPrism({
      spokenName: "Karthik",
      documentName: "Kartik",
    });
    expect(res.verdict).toBe("needs_review");
    expect(res.probability).toBe(0.62);
  });

  it("enforces Bulbul 2500-char limit", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ audios: ["UklGRg=="] }), { status: 200 })
    );

    const longText = "अ".repeat(BULBUL_MAX_CHARS + 200);
    const res = await synthesizeSpeech({
      text: longText,
      languageCode: "hi-IN",
    });

    expect(res.truncated).toBe(true);
    expect(res.audioBase64).toBe("UklGRg==");
    const payload = JSON.parse(String(fetchMock.mock.calls[0][1]?.body));
    expect(payload.inputs[0].length).toBe(BULBUL_MAX_CHARS);
    expect(payload.model).toBe("bulbul:v4-flash");
  });

  it("retries once on 429 rate limit and succeeds", async () => {
    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(new Response("rate limited", { status: 429 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ choices: [{ message: { content: "ok" } }] }), {
          status: 200,
        })
      );

    const out = await chatComplete({
      messages: [{ role: "user", content: "ping" }],
    });
    expect(out).toBe("ok");
  });
});
