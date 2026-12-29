import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readReadBack } from "@/lib/intake/draft-token";
import * as poolModule from "@/lib/db/pool";
import { resetRateLimits } from "@/lib/intake/guards";
import {
  DOC_INTAKE_RATE_LIMIT,
  SECOND_CHECK_FAILED_REASON,
  matchesDeclaredType,
  runDocIntake,
  type DocIntakeDeps,
  type DocUpload,
} from "@/lib/intake/doc-intake";
import { readDraft } from "@/lib/intake/draft-token";
import { saveCard } from "@/lib/intake/save-card";
import * as sarvam from "@/lib/sarvam";
import { POST } from "@/app/api/doc-intake/route";

vi.mock("@/lib/sarvam", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/sarvam")>()),
  extractDocument: vi.fn(),
  chatComplete: vi.fn(),
  verifyMatchWithPrism: vi.fn(),
  transliterateName: vi.fn(),
  translateText: vi.fn(async (p: { input: string }) => p.input),
  synthesizeSpeech: vi.fn(async () => ({ audioBase64: "UklGRg==" })),
}));

const EVENT_ID = "11111111-1111-4111-8111-111111111111";
const CARD_ID = "22222222-2222-4222-8222-222222222222";
const DOC_TEXT = `ADMISSION LETTER ${"lorem ipsum dolor ".repeat(40)} Name: Kartik Rao, IIT Madras, Mentor`;
const READING = JSON.stringify({
  fullNameEn: "Kartik Rao",
  fields: { college: "IIT Madras", role: "Mentor" },
});
const PDF_BYTES = Buffer.concat([Buffer.from("%PDF-1.7 "), Buffer.alloc(64, 0x41)]);

const dbResult = (rows: Record<string, unknown>[]) => ({
  rows,
  rowCount: rows.length,
  command: "",
  oid: 0,
  fields: [],
});

function mockDb(eventRows = [{ theme_config: { fields: ["name", "college", "role"] } }]) {
  return vi.spyOn(poolModule, "dbQuery").mockImplementation(async (text: string) =>
    text.startsWith("SELECT") ? dbResult(eventRows) : dbResult([{ id: CARD_ID }])
  );
}

function insertCalls(db: ReturnType<typeof mockDb>) {
  return db.mock.calls.filter(([text]) => text.includes("INSERT INTO cards"));
}

/** The Token Factory wrapper is new, so it is exercised through global fetch. */
function mockSecondModel(content: string, status = 200) {
  const fetchMock = vi.fn(
    async (url: string | URL | Request, init?: RequestInit) => {
      void url;
      void init;
      return new Response(JSON.stringify({ choices: [{ message: { content } }] }), { status });
    }
  );
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

interface FormOptions {
  bytes?: Buffer;
  type?: string;
  eventId?: string;
  languageCode?: string;
  spokenDraft?: unknown;
  audioLater?: boolean;
  headers?: Record<string, string>;
}

function buildRequest(options: FormOptions = {}): Request {
  const form = new FormData();
  const bytes = options.bytes ?? PDF_BYTES;
  form.append(
    "document",
    new File([new Uint8Array(bytes)], "my-letter.pdf", { type: options.type ?? "application/pdf" })
  );
  form.append("eventId", options.eventId ?? EVENT_ID);
  form.append("languageCode", options.languageCode ?? "ta-IN");
  if (options.spokenDraft !== undefined) {
    form.append("spokenDraft", JSON.stringify(options.spokenDraft));
  }
  if (options.audioLater) form.append("audioLater", "1");
  return new Request("http://localhost:3000/api/doc-intake", {
    method: "POST",
    body: form,
    headers: {
      "x-forwarded-for": "203.0.113.9",
      // Request does not set this for a FormData body, a browser does.
      "content-length": String(Math.min(bytes.length, 4096) + 1024),
      ...options.headers,
    },
  });
}

const NATIVE = "கார்த்திக் ராவ்";
/** Transliteration mock that answers by direction. */
function mockTransliteration(toEnglish: string, toNative: string) {
  vi.mocked(sarvam.transliterateName).mockImplementation(async (p) =>
    p.targetLanguageCode === "en-IN" ? toEnglish : toNative
  );
}

const SPOKEN = { fullNameEn: "Karthik Rao", fullNameNative: NATIVE, fields: {} };

beforeEach(() => {
  resetRateLimits();
  vi.stubEnv("SARVAM_API_KEY", "test-key");
  vi.mocked(sarvam.extractDocument).mockResolvedValue({ extractedText: DOC_TEXT, fields: {}, raw: {} });
  vi.mocked(sarvam.chatComplete).mockResolvedValue(READING);
  vi.mocked(sarvam.transliterateName).mockResolvedValue(NATIVE);
  vi.mocked(sarvam.verifyMatchWithPrism).mockResolvedValue({
    isMatch: true,
    probability: 0.95,
    verdict: "auto_match",
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

describe("POST /api/doc-intake refusals", () => {
  it("returns 413 for an oversize file and for an oversize Content-Length", async () => {
    const db = mockDb();
    const big = Buffer.concat([Buffer.from("%PDF"), Buffer.alloc(5 * 1024 * 1024 + 1)]);
    expect((await POST(buildRequest({ bytes: big }))).status).toBe(413);
    const declared = buildRequest({ headers: { "content-length": String(9 * 1024 * 1024) } });
    expect((await POST(declared)).status).toBe(413);
    expect(sarvam.extractDocument).not.toHaveBeenCalled();
    expect(db).not.toHaveBeenCalled();
  });

  it("returns 411 without reading the body when Content-Length is missing or not a number", async () => {
    const db = mockDb();
    for (const value of [null, "abc", "-5", "12.5", ""]) {
      const req = buildRequest();
      if (value === null) req.headers.delete("content-length");
      else req.headers.set("content-length", value);
      const formData = vi.spyOn(req, "formData");
      const res = await POST(req);
      expect(res.status).toBe(411);
      expect((await res.json()).code).toBe("LENGTH_REQUIRED");
      expect(formData).not.toHaveBeenCalled();
    }
    expect(db).not.toHaveBeenCalled();
  });

  it("returns 415 for a type that is not allowed or does not match the bytes", async () => {
    mockDb();
    expect((await POST(buildRequest({ type: "image/tiff" }))).status).toBe(415);
    expect((await POST(buildRequest({ type: "image/png" }))).status).toBe(415);
    expect(sarvam.extractDocument).not.toHaveBeenCalled();
  });

  it("checks real PNG, JPEG and PDF signatures against the declared type", () => {
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d]);
    const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46]);
    expect(matchesDeclaredType(png, "image/png")).toBe(true);
    expect(matchesDeclaredType(jpeg, "image/jpeg")).toBe(true);
    expect(matchesDeclaredType(jpeg, "IMAGE/JPEG; charset=binary")).toBe(true);
    expect(matchesDeclaredType(PDF_BYTES, "application/pdf")).toBe(true);
    expect(matchesDeclaredType(png, "image/jpeg")).toBe(false);
    expect(matchesDeclaredType(jpeg, "image/png")).toBe(false);
    expect(matchesDeclaredType(png, "application/pdf")).toBe(false);
    expect(matchesDeclaredType(Buffer.from("GIF89a"), "image/gif")).toBe(false);
    expect(matchesDeclaredType(Buffer.alloc(0), "image/png")).toBe(false);
  });

  it("accepts real PNG and JPEG uploads and names them by type", async () => {
    mockDb();
    mockSecondModel(READING);
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);
    const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
    expect((await POST(buildRequest({ bytes: png, type: "image/png" }))).status).toBe(200);
    expect((await POST(buildRequest({ bytes: jpeg, type: "image/jpeg" }))).status).toBe(200);
    const names = vi.mocked(sarvam.extractDocument).mock.calls.map(([p]) => p.filename);
    expect(names).toEqual(["document.png", "document.jpeg"]);
  });

  it("wipes the upload in finally when the signature check returns 415", async () => {
    mockDb();
    const fill = vi.spyOn(Buffer.prototype, "fill");
    const bytes = Buffer.concat([Buffer.from("not a png at all"), Buffer.alloc(50, 0x42)]);
    const res = await POST(buildRequest({ bytes, type: "image/png" }));
    expect(res.status).toBe(415);
    const wiped = fill.mock.contexts.filter(
      (buffer, i) => (buffer as Buffer).length === bytes.length && fill.mock.calls[i][0] === 0
    );
    expect(wiped).toHaveLength(1);
    expect((wiped[0] as Buffer).every((b) => b === 0)).toBe(true);
    expect(sarvam.extractDocument).not.toHaveBeenCalled();
  });

  it("returns 400 for an empty file", async () => {
    mockDb();
    const form = new FormData();
    form.append("document", new File([], "empty.pdf", { type: "application/pdf" }));
    form.append("eventId", EVENT_ID);
    form.append("languageCode", "ta-IN");
    const req = new Request("http://localhost:3000/api/doc-intake", {
      method: "POST",
      body: form,
      headers: { "content-length": "300" },
    });
    const res = await POST(req);
    expect(res.status).toBe(400);
    expect((await res.json()).code).toBe("DOCUMENT_REQUIRED");
  });

  it("returns 400 when the spoken English name has no Latin letter", async () => {
    mockDb();
    for (const fullNameEn of ["", "   ", "கார்த்திக்", "12345", "!!!"]) {
      const res = await POST(buildRequest({ spokenDraft: { fullNameEn, fields: {} } }));
      expect(res.status).toBe(400);
      const body = await res.json();
      expect(body.code).toBe("BAD_SPOKEN_DRAFT");
      expect(body.error).toBe("spokenDraft.fullNameEn must be the name written in English letters");
    }
    expect(sarvam.extractDocument).not.toHaveBeenCalled();
  });

  it("returns 400 for a bad language, event id, spoken draft or missing file", async () => {
    mockDb();
    const badLanguage = await POST(buildRequest({ languageCode: "fr-FR" }));
    expect(badLanguage.status).toBe(400);
    expect((await badLanguage.json()).code).toBe("BAD_LANGUAGE");
    expect((await POST(buildRequest({ eventId: "nope" }))).status).toBe(400);
    expect((await POST(buildRequest({ spokenDraft: { fullNameEn: 7 } }))).status).toBe(400);
    const empty = new Request("http://localhost:3000/api/doc-intake", {
      method: "POST",
      body: new FormData(),
      headers: { "content-length": "44" },
    });
    expect((await POST(empty)).status).toBe(400);
  });

  it("returns 404 for an unknown event before any Sarvam call", async () => {
    const db = mockDb([]);
    const res = await POST(buildRequest());
    expect(res.status).toBe(404);
    expect(sarvam.extractDocument).not.toHaveBeenCalled();
    expect(insertCalls(db)).toHaveLength(0);
  });

  it("returns 429 with Retry-After once one IP passes the limit, whatever the event", async () => {
    mockDb();
    mockSecondModel(READING);
    for (let i = 0; i < DOC_INTAKE_RATE_LIMIT; i++) {
      expect((await POST(buildRequest())).status).toBe(200);
    }
    const res = await POST(buildRequest());
    expect(res.status).toBe(429);
    expect(Number(res.headers.get("Retry-After"))).toBeGreaterThan(0);
    const otherEvent = buildRequest({ eventId: "44444444-4444-4444-8444-444444444444" });
    expect((await POST(otherEvent)).status).toBe(429);
    // Entries the client types on the left of x-forwarded-for do not give a new allowance.
    const spoofed = buildRequest({ headers: { "x-forwarded-for": "10.9.8.7, 203.0.113.9" } });
    expect((await POST(spoofed)).status).toBe(429);
    const otherIp = buildRequest({ headers: { "x-forwarded-for": "203.0.113.10" } });
    expect((await POST(otherIp)).status).toBe(200);
  });
});

describe("POST /api/doc-intake rate limit order", () => {
  it("counts refused requests and answers 429 before the form is read", async () => {
    mockDb();
    for (let i = 0; i < DOC_INTAKE_RATE_LIMIT; i++) {
      expect((await POST(buildRequest({ languageCode: "fr-FR" }))).status).toBe(400);
    }
    const req = buildRequest({ languageCode: "fr-FR" });
    const formData = vi.spyOn(req, "formData");
    expect((await POST(req)).status).toBe(429);
    expect(formData).not.toHaveBeenCalled();
  });
});

describe("POST /api/doc-intake failures", () => {
  it("returns 502 and inserts nothing when extraction fails, 504 when it times out", async () => {
    const db = mockDb();
    mockSecondModel(READING);
    vi.mocked(sarvam.extractDocument).mockRejectedValueOnce(
      new sarvam.SarvamApiError("boom", 500, "/doc-ai/v1/extract")
    );
    const res = await POST(buildRequest());
    expect(res.status).toBe(502);
    expect((await res.json()).code).toBe("DOC_AI_FAILED");

    vi.mocked(sarvam.extractDocument).mockRejectedValueOnce(
      new sarvam.SarvamApiError("aborted", 504, "/doc-ai/v1/extract")
    );
    expect((await POST(buildRequest())).status).toBe(504);
    expect(sarvam.chatComplete).not.toHaveBeenCalled();
    expect(insertCalls(db)).toHaveLength(0);
  });

  it("returns 504 and inserts nothing when 105B times out", async () => {
    const db = mockDb();
    mockSecondModel(READING);
    vi.mocked(sarvam.chatComplete).mockRejectedValueOnce(
      new sarvam.SarvamApiError("aborted", 504, "/v2/chat/completions")
    );
    const res = await POST(buildRequest());
    expect(res.status).toBe(504);
    expect((await res.json()).code).toBe("STRUCTURE_FAILED");
    expect(insertCalls(db)).toHaveLength(0);
  });

  it("returns 422 for an empty document and 502 for unreadable model JSON", async () => {
    const db = mockDb();
    mockSecondModel(READING);
    vi.mocked(sarvam.extractDocument).mockResolvedValueOnce({ extractedText: "", fields: {}, raw: {} });
    expect((await POST(buildRequest())).status).toBe(422);

    vi.mocked(sarvam.chatComplete).mockResolvedValueOnce("Sorry, I cannot help.");
    const res = await POST(buildRequest());
    expect(res.status).toBe(502);
    expect((await res.json()).code).toBe("STRUCTURE_FAILED");
    expect(insertCalls(db)).toHaveLength(0);
  });

  it("returns 500 without leaking the error when the database fails", async () => {
    vi.spyOn(poolModule, "dbQuery").mockRejectedValue(new Error(`db down: ${DOC_TEXT}`));
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await POST(buildRequest());
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("lorem");
    expect(log.mock.calls).toEqual([["doc-intake failed", "Error"]]);
  });

  it("does not log refusals or Sarvam failures", async () => {
    mockDb();
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(sarvam.extractDocument).mockRejectedValueOnce(new Error("down"));
    expect((await POST(buildRequest())).status).toBe(502);
    expect((await POST(buildRequest({ type: "image/tiff" }))).status).toBe(415);
    expect(log).not.toHaveBeenCalled();
  });
});

describe("POST /api/doc-intake decisions", () => {
  it("drafts a clean document as pending, saves nothing and skips Prism without a spoken draft", async () => {
    const db = mockDb();
    const fetchMock = mockSecondModel(READING);
    const res = await POST(buildRequest());
    expect(res.status).toBe(200);
    const { draftToken, readBackText, ...body } = await res.json();
    expect(readBackText).toContain(NATIVE);
    expect(readDraft(draftToken)).toMatchObject({ eventId: EVENT_ID, source: "document", flagReasons: [], draft: body.cardDraft });
    expect(body).toEqual({
      cardDraft: { languageCode: "ta-IN", fullNameEn: "Kartik Rao", fullNameNative: NATIVE, fields: { college: "IIT Madras", role: "Mentor" } },
      readBackAudioBase64: "UklGRg==",
      status: "pending",
      extractedFields: { college: "IIT Madras", role: "Mentor" },
      fullNameEn: "Kartik Rao",
      fullNameNative: NATIVE,
      prismConfidence: null,
      flagReasons: [],
    });
    expect(sarvam.verifyMatchWithPrism).not.toHaveBeenCalled();
    expect(insertCalls(db)).toHaveLength(0);

    const sent = JSON.parse(String(fetchMock.mock.calls[0][1]?.body));
    expect(String(fetchMock.mock.calls[0][0])).toContain("/v2/chat/completions");
    expect(sent).toMatchObject({ model: "gemma4", reasoning_effort: "low", max_tokens: 2048 });
    expect(sent.messages).toEqual(vi.mocked(sarvam.chatComplete).mock.calls[0][0].messages);
    // Page text mode: no field names, so 105B and the second model both read
    // the same text on their own. The participant's language is passed on.
    const extractArgs = vi.mocked(sarvam.extractDocument).mock.calls[0][0];
    expect(extractArgs).toMatchObject({ filename: "document.pdf", languageCode: "ta-IN" });
    expect(extractArgs.fieldNames).toBeUndefined();
    expect(extractArgs.prompt).toBeUndefined();
  });

  it("uses SARVAM_SECOND_MODEL when it is set", async () => {
    mockDb();
    vi.stubEnv("SARVAM_SECOND_MODEL", "qwen38-27b");
    const fetchMock = mockSecondModel(READING);
    await POST(buildRequest());
    expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body)).model).toBe("qwen38-27b");
  });

  it("keeps the spoken names and stays pending when Prism says auto_match", async () => {
    mockDb();
    mockSecondModel(READING);
    const body = await (await POST(buildRequest({ spokenDraft: SPOKEN }))).json();
    expect(body).toMatchObject({
      status: "pending",
      fullNameEn: "Karthik Rao",
      fullNameNative: "கார்த்திக் ராவ்",
      prismConfidence: 0.95,
      flagReasons: [],
    });
    expect(sarvam.verifyMatchWithPrism).toHaveBeenCalledWith({
      spokenName: "Karthik Rao",
      documentName: "Kartik Rao",
    });
    expect(sarvam.transliterateName).toHaveBeenCalledWith({
      input: "Karthik Rao",
      sourceLanguageCode: "en-IN",
      targetLanguageCode: "ta-IN",
    });
  });

  it("accepts a client native name that only differs by Unicode form or spaces", async () => {
    mockDb();
    mockSecondModel(READING);
    // A Devanagari nukta letter has two spellings: one code point (U+095B)
    // or the base letter plus the nukta sign. Only normalising makes them equal.
    const oneCodePoint = "कार्तिक रा\u095b";
    const twoCodePoints = "कार्तिक रा\u091c\u093c";
    expect(oneCodePoint).not.toBe(twoCodePoints);
    vi.mocked(sarvam.transliterateName).mockResolvedValue(twoCodePoints);
    const draft = { ...SPOKEN, fullNameNative: `  ${oneCodePoint} ` };
    const body = await (
      await POST(buildRequest({ spokenDraft: draft, languageCode: "hi-IN" }))
    ).json();
    expect(body.status).toBe("pending");
    expect(body.flagReasons).toEqual([]);
    expect(body.fullNameNative).toBe(oneCodePoint);
  });

  it("flags a client native name that differs from the server transliteration", async () => {
    const db = mockDb();
    mockSecondModel(READING);
    const draft = { ...SPOKEN, fullNameNative: "Organiser Approved VIP" };
    const body = await (await POST(buildRequest({ spokenDraft: draft }))).json();
    expect(body.status).toBe("flagged");
    expect(body.fullNameNative).toBe("Organiser Approved VIP");
    expect(body.flagReasons).toEqual([
      `Native name "Organiser Approved VIP" was supplied by the participant and differs from the machine transliteration "${NATIVE}". Either one may be wrong, please check the spelling`,
    ]);
    expect(insertCalls(db)).toHaveLength(0);
    expect(readDraft(body.draftToken)?.flagReasons).toEqual(body.flagReasons);
  });

  it("flags a client native name that could not be checked", async () => {
    mockDb();
    mockSecondModel(READING);
    vi.mocked(sarvam.transliterateName).mockRejectedValue(new Error("down"));
    const body = await (await POST(buildRequest({ spokenDraft: SPOKEN }))).json();
    expect(body.status).toBe("flagged");
    expect(body.fullNameNative).toBe(NATIVE);
    expect(body.flagReasons).toEqual([
      `Native name "${NATIVE}" was supplied by the participant and could not be checked`,
    ]);
  });

  it("uses the server transliteration when the draft has no native name", async () => {
    mockDb();
    mockSecondModel(READING);
    const draft = { fullNameEn: "Karthik Rao", fields: {} };
    const body = await (await POST(buildRequest({ spokenDraft: draft }))).json();
    expect(body).toMatchObject({ status: "pending", fullNameNative: NATIVE });
  });

  describe("when the document prints the name in native script", () => {
    const DOC_NATIVE = "கார்த்திக் ராவ்";
    const withNative = (fullNameEn = "Kartik Rao") =>
      JSON.stringify({
        fullNameEn,
        fullNameNative: DOC_NATIVE,
        fields: { college: "IIT Madras", role: "Mentor" },
      });
    const useReading = (reading: string) => {
      mockDb();
      mockSecondModel(reading);
      vi.mocked(sarvam.chatComplete).mockResolvedValue(reading);
      mockTransliteration("Karthik Rao", "கார்திக் ராவ்");
    };
    const toEnglishCalls = () =>
      vi.mocked(sarvam.transliterateName).mock.calls.filter(([p]) => p.targetLanguageCode === "en-IN");
    const toNativeCalls = () =>
      vi.mocked(sarvam.transliterateName).mock.calls.filter(([p]) => p.targetLanguageCode !== "en-IN");

    it("uses the printed native name once it reads like the English name", async () => {
      useReading(withNative());
      const body = await (await POST(buildRequest())).json();
      expect(body).toMatchObject({ status: "pending", fullNameNative: DOC_NATIVE, flagReasons: [] });
      expect(toEnglishCalls()).toEqual([
        [{ input: DOC_NATIVE, sourceLanguageCode: "ta-IN", targetLanguageCode: "en-IN" }],
      ]);
      expect(toNativeCalls()).toHaveLength(0);
    });

    it("uses the printed Odia name instead of a wrong machine transliteration", async () => {
      const reading = JSON.stringify({
        fullNameEn: "Subhashree Panda",
        fullNameNative: "ସୁଭଶ୍ରୀ ପଣ୍ଡା",
        fields: { college: "IIT Madras", role: "Mentor" },
      });
      useReading(reading);
      mockTransliteration("Subhashri Panda", "ସୁଭାଷ୍ରୀ ପାଣ୍ଡେ");
      const body = await (await POST(buildRequest({ languageCode: "od-IN" }))).json();
      expect(body).toMatchObject({
        status: "pending",
        fullNameEn: "Subhashree Panda",
        fullNameNative: "ସୁଭଶ୍ରୀ ପଣ୍ଡା",
        flagReasons: [],
      });
      expect(toNativeCalls()).toHaveLength(0);
    });

    it("does not put a Devanagari name on a Tamil card", async () => {
      const reading = JSON.stringify({
        fullNameEn: "Ananya Tripathi",
        fullNameNative: "अनन्या त्रिपाठी",
        fields: { college: "IIT Madras", role: "Mentor" },
      });
      useReading(reading);
      mockTransliteration("Ananya Tripathi", "அனன்யா திரிபாதி");
      const body = await (await POST(buildRequest({ languageCode: "ta-IN" }))).json();
      expect(body.status).toBe("flagged");
      expect(body.fullNameNative).toBe("அனன்யா திரிபாதி");
      expect(body.flagReasons).toEqual([
        'Native name "अनन्या त्रिपाठी" is printed on the document but was not used: it is not in Tamil script',
      ]);
      expect(toEnglishCalls()).toHaveLength(0);
    });

    it("does not take another person's native name printed next to the holder's English name", async () => {
      const reading = JSON.stringify({
        fullNameEn: "Ananya Tripathi",
        fullNameNative: "रमेश त्रिपाठी",
        fields: { college: "IIT Madras", role: "Mentor" },
      });
      useReading(reading);
      mockTransliteration("Ramesh Tripathi", "अनन्या त्रिपाठी");
      const body = await (await POST(buildRequest({ languageCode: "hi-IN" }))).json();
      expect(body.status).toBe("flagged");
      expect(body.fullNameNative).toBe("अनन्या त्रिपाठी");
      expect(body.flagReasons).toEqual([
        'Native name "रमेश त्रिपाठी" is printed on the document but was not used: it reads as "Ramesh Tripathi", which does not match "Ananya Tripathi"',
      ]);
    });

    it("falls back and flags when the printed native name cannot be checked", async () => {
      useReading(withNative());
      vi.mocked(sarvam.transliterateName).mockImplementation(async (p) => {
        if (p.targetLanguageCode === "en-IN") throw new Error("down");
        return "கார்திக் ராவ்";
      });
      const body = await (await POST(buildRequest())).json();
      expect(body.status).toBe("flagged");
      expect(body.fullNameNative).toBe("கார்திக் ராவ்");
      expect(body.flagReasons).toEqual([
        `Native name "${DOC_NATIVE}" is printed on the document but was not used: it could not be checked against the English name`,
      ]);
    });

    it("accepts a client native name that equals the printed one", async () => {
      useReading(withNative());
      const body = await (await POST(buildRequest({ spokenDraft: SPOKEN }))).json();
      expect(body).toMatchObject({ status: "pending", fullNameNative: DOC_NATIVE, flagReasons: [] });
      expect(toNativeCalls()).toHaveLength(0);
    });

    it("flags a client native name that differs from the printed one", async () => {
      useReading(withNative());
      const draft = { ...SPOKEN, fullNameNative: "கார்திக் ராவ்" };
      const body = await (await POST(buildRequest({ spokenDraft: draft }))).json();
      expect(body.fullNameNative).toBe("கார்திக் ராவ்");
      expect(body.flagReasons).toEqual([
        `Native name "கார்திக் ராவ்" was supplied by the participant and differs from "${DOC_NATIVE}" printed on the document`,
      ]);
    });

    it("does not borrow the printed native name when the names were not accepted as one person", async () => {
      useReading(withNative());
      vi.mocked(sarvam.verifyMatchWithPrism).mockResolvedValue({
        isMatch: false,
        probability: 0.04,
        verdict: "mismatch",
      });
      const draft = { fullNameEn: "Suresh Kumar", fields: {} };
      const body = await (await POST(buildRequest({ spokenDraft: draft }))).json();
      expect(body.status).toBe("flagged");
      expect(body.fullNameNative).toBe("கார்திக் ராவ்");
      expect(toNativeCalls()).toHaveLength(1);
    });

    it("makes an English name from a native-only document and flags it", async () => {
      useReading(withNative(DOC_NATIVE));
      vi.mocked(sarvam.transliterateName).mockResolvedValue("Karthik Rao");
      const body = await (await POST(buildRequest())).json();
      expect(body).toMatchObject({
        status: "flagged",
        fullNameEn: "Karthik Rao",
        fullNameNative: DOC_NATIVE,
      });
      expect(body.flagReasons).toEqual([
        `English name "Karthik Rao" was machine-made from "${DOC_NATIVE}" on the document, please check the spelling`,
      ]);
      expect(sarvam.transliterateName).toHaveBeenCalledWith({
        input: DOC_NATIVE,
        sourceLanguageCode: "ta-IN",
        targetLanguageCode: "en-IN",
      });
    });

    it("returns 422 when a native-only name cannot be turned into English", async () => {
      useReading(withNative(DOC_NATIVE));
      vi.mocked(sarvam.transliterateName).mockRejectedValue(new Error("down"));
      const res = await POST(buildRequest());
      expect(res.status).toBe(422);
      expect((await res.json()).code).toBe("NAME_NOT_FOUND");
    });
  });

  it("cleans the spoken name before it goes to Prism", async () => {
    mockDb();
    mockSecondModel(READING);
    const draft = { ...SPOKEN, fullNameEn: 'Karthik\n"Rao"\u0007 `x`' };
    const body = await (await POST(buildRequest({ spokenDraft: draft }))).json();
    expect(sarvam.verifyMatchWithPrism).toHaveBeenCalledWith({
      spokenName: "Karthik Rao x",
      documentName: "Kartik Rao",
    });
    expect(body.fullNameEn).toBe('Karthik "Rao" `x`');
  });

  it("never auto-matches names that are spelled too differently, whatever Prism says", async () => {
    mockDb();
    mockSecondModel(READING);
    const draft = { fullNameEn: "Suresh Kumar", fields: {} };
    const body = await (await POST(buildRequest({ spokenDraft: draft }))).json();
    expect(body.status).toBe("flagged");
    expect(body.prismConfidence).toBe(0.95);
    expect(body.flagReasons).toEqual([
      'Prism confidence 0.95, but spoken "Suresh Kumar" and document "Kartik Rao" are spelled too differently to accept without review',
    ]);
  });

  it("flags a spoken name when the document has no name, without calling Prism", async () => {
    mockDb();
    const noName = JSON.stringify({ fullNameEn: "", fields: { college: "IIT Madras", role: "Mentor" } });
    mockSecondModel(noName);
    vi.mocked(sarvam.chatComplete).mockResolvedValue(noName);
    const body = await (await POST(buildRequest({ spokenDraft: SPOKEN }))).json();
    expect(body).toMatchObject({ status: "flagged", fullNameEn: "Karthik Rao", prismConfidence: null });
    expect(body.flagReasons).toEqual([
      'No English-letter name found in the document to compare with spoken "Karthik Rao"',
    ]);
    expect(sarvam.verifyMatchWithPrism).not.toHaveBeenCalled();
  });

  it("drops spoken draft fields that the event does not ask for", async () => {
    mockDb();
    const partial = JSON.stringify({ fullNameEn: "Kartik Rao", fields: { college: "IIT Madras" } });
    mockSecondModel(partial);
    vi.mocked(sarvam.chatComplete).mockResolvedValue(partial);
    const draft = { ...SPOKEN, fields: { Role: "Mentor", isAdmin: "true", status: "valid" } };
    const body = await (await POST(buildRequest({ spokenDraft: draft }))).json();
    expect(readDraft(body.draftToken)?.draft.fields).toEqual({
      college: "IIT Madras",
      role: "Mentor",
    });
    // The role is only the participant's word, so the card is not left pending.
    expect(body.status).toBe("flagged");
    expect(body.flagReasons).toEqual([
      "role was given by the participant and is not on the document",
    ]);
  });

  it("reads a bilingual name line without a flag", async () => {
    mockDb();
    const reading = JSON.stringify({
      fullNameEn: "கார்த்திக் ராவ் / Kartik Rao",
      fields: { college: "IIT Madras", role: "Mentor" },
    });
    mockSecondModel(reading);
    vi.mocked(sarvam.chatComplete).mockResolvedValue(reading);
    mockTransliteration("Karthik Rao", "கார்திக் ராவ்");
    const body = await (await POST(buildRequest())).json();
    expect(body).toMatchObject({
      status: "pending",
      fullNameEn: "Kartik Rao",
      fullNameNative: "கார்த்திக் ராவ்",
      flagReasons: [],
    });
  });

  it("flags the card when the document name slot had to be taken apart", async () => {
    mockDb();
    const reading = JSON.stringify({
      fullNameEn: "Kartik (கார்த்திக்) Rao",
      fields: { college: "IIT Madras", role: "Mentor" },
    });
    mockSecondModel(reading);
    vi.mocked(sarvam.chatComplete).mockResolvedValue(reading);
    mockTransliteration("Karthik Rao", "கார்திக் ராவ்");
    const body = await (await POST(buildRequest())).json();
    expect(body.status).toBe("flagged");
    expect(body.fullNameEn).toBe("Kartik Rao");
    expect(body.flagReasons).toContain(
      'Document name was read as "Kartik (கார்த்திக்) Rao" and had to be split or trimmed, please check the name'
    );
  });

  it("flags the Prism middle band and keeps the holder's spelling", async () => {
    mockDb();
    mockSecondModel(READING);
    vi.mocked(sarvam.verifyMatchWithPrism).mockResolvedValue({
      isMatch: true,
      probability: 0.54,
      verdict: "needs_review",
    });
    const body = await (await POST(buildRequest({ spokenDraft: SPOKEN }))).json();
    expect(body.status).toBe("flagged");
    expect(body.fullNameEn).toBe("Karthik Rao");
    expect(body.prismConfidence).toBe(0.54);
    expect(body.flagReasons).toEqual([
      'Prism confidence 0.54: spoken "Karthik Rao" vs document "Kartik Rao"',
    ]);
    expect(readDraft(body.draftToken)).toMatchObject({ prismConfidence: 0.54, flagReasons: body.flagReasons });
  });

  it("flags with a null confidence when Prism fails", async () => {
    mockDb();
    mockSecondModel(READING);
    vi.mocked(sarvam.verifyMatchWithPrism).mockRejectedValue(new Error("prism down"));
    const body = await (await POST(buildRequest({ spokenDraft: SPOKEN }))).json();
    expect(body.status).toBe("flagged");
    expect(body.prismConfidence).toBeNull();
    expect(body.flagReasons).toEqual([
      'Name check could not run: spoken "Karthik Rao" and document "Kartik Rao" were not compared',
    ]);
  });

  it("flags a Token Factory disagreement and keeps the first reading", async () => {
    mockDb();
    mockSecondModel(
      '```json\n{"fullNameEn": "Kartik Rao", "fields": {"college": "IIT Bombay", "role": "mentor"}}\n```'
    );
    const body = await (await POST(buildRequest())).json();
    expect(body.status).toBe("flagged");
    expect(body.extractedFields.college).toBe("IIT Madras");
    expect(body.flagReasons).toEqual([
      'Second model read college as "IIT Bombay", first model read "IIT Madras"',
    ]);
  });

  it("flags instead of failing when the second model errors or returns no JSON", async () => {
    mockDb();
    mockSecondModel("", 500);
    const failed = await POST(buildRequest());
    expect(failed.status).toBe(200);
    expect((await failed.json()).flagReasons).toEqual([SECOND_CHECK_FAILED_REASON]);

    mockSecondModel("");
    expect((await (await POST(buildRequest())).json()).flagReasons).toEqual([
      SECOND_CHECK_FAILED_REASON,
    ]);

    vi.stubGlobal("fetch", vi.fn(async () => new Response("", { status: 200 })));
    expect((await (await POST(buildRequest())).json()).flagReasons).toEqual([
      SECOND_CHECK_FAILED_REASON,
    ]);
  });

  it("flags missing required fields and a failed transliteration", async () => {
    mockDb();
    const partial = JSON.stringify({ fullNameEn: "Kartik Rao", fields: { college: "IIT Madras" } });
    mockSecondModel(partial);
    vi.mocked(sarvam.chatComplete).mockResolvedValue(partial);
    vi.mocked(sarvam.transliterateName).mockRejectedValue(new Error("down"));
    const body = await (await POST(buildRequest())).json();
    expect(body.status).toBe("flagged");
    expect(body.fullNameNative).toBe("Kartik Rao");
    expect(body.flagReasons).toEqual([
      "Missing required field: role",
      "Native script name could not be generated, English name is shown instead",
    ]);
  });
});

describe("document retention", () => {
  function deps(overrides: Partial<DocIntakeDeps>): DocIntakeDeps {
    return {
      extractDocument: vi.fn().mockResolvedValue({ extractedText: DOC_TEXT, fields: {}, raw: {} }),
      chatComplete: vi.fn().mockResolvedValue(READING),
      secondOpinionComplete: vi.fn().mockResolvedValue(READING),
      verifyMatchWithPrism: vi.fn(),
      transliterateName: vi.fn().mockResolvedValue("கார்திக் ராவ்"),
      dbQuery: vi.fn(async (text: string) =>
        text.startsWith("SELECT")
          ? dbResult([{ theme_config: { fields: ["college", "role"] } }])
          : dbResult([{ id: CARD_ID }])
      ) as unknown as DocIntakeDeps["dbQuery"],
      readBack: vi.fn().mockResolvedValue({ text: "read back", audioBase64: null }),
      ...overrides,
    };
  }
  const input = (upload: DocUpload) => ({
    upload,
    eventId: EVENT_ID,
    languageCode: "ta-IN" as const,
    spokenDraft: null,
  });

  it("wipes and drops the upload in finally when extraction throws", async () => {
    const bytes = Buffer.from(PDF_BYTES);
    const upload: DocUpload = { bytes, mimeType: "application/pdf" };
    const d = deps({ extractDocument: vi.fn().mockRejectedValue(new Error("doc ai down")) });
    await expect(runDocIntake(input(upload), d)).rejects.toMatchObject({ status: 502 });
    expect(upload.bytes).toBeNull();
    expect(bytes.every((b) => b === 0)).toBe(true);
    expect(d.dbQuery).toHaveBeenCalledTimes(1);
  });

  it("wipes the upload when the event lookup throws before extraction", async () => {
    const bytes = Buffer.from(PDF_BYTES);
    const upload: DocUpload = { bytes, mimeType: "application/pdf" };
    const d = deps({ dbQuery: vi.fn().mockRejectedValue(new Error("db down")) });
    await expect(runDocIntake(input(upload), d)).rejects.toThrow("db down");
    expect(upload.bytes).toBeNull();
    expect(bytes.every((b) => b === 0)).toBe(true);
    expect(d.extractDocument).not.toHaveBeenCalled();
  });

  it("has already wiped the upload before the fields are structured", async () => {
    const bytes = Buffer.from(PDF_BYTES);
    const upload: DocUpload = { bytes, mimeType: "application/pdf" };
    const chat = vi.fn(async () => {
      expect(upload.bytes).toBeNull();
      expect(bytes.every((b) => b === 0)).toBe(true);
      return READING;
    });
    await runDocIntake(input(upload), deps({ chatComplete: chat }));
    expect(chat).toHaveBeenCalledTimes(1);
  });

  it("puts no file bytes and no extracted full text in SQL, the response or the token", async () => {
    const bytes = Buffer.from(PDF_BYTES);
    const fileAsBase64 = bytes.toString("base64");
    const fileAsText = bytes.toString("latin1");
    const d = deps({});
    const result = await runDocIntake(input({ bytes, mimeType: "application/pdf" }), d);

    const calls = vi.mocked(d.dbQuery).mock.calls;
    expect(calls.some(([text]) => text.includes("INSERT"))).toBe(false);
    const everything = JSON.stringify(calls) + JSON.stringify(result) + JSON.stringify(readDraft(result.draftToken));
    expect(everything).not.toContain("lorem ipsum");
    expect(everything).not.toContain("ADMISSION LETTER");
    expect(everything).not.toContain(fileAsBase64);
    expect(everything).not.toContain(fileAsText);
    expect(everything).not.toContain("%PDF");
  });

  it("saveCard decides the status from the flag reasons", async () => {
    const db = vi.fn(async (_sql: string, params: unknown[] = []) =>
      dbResult([{ status: params[2] }])
    ) as unknown as DocIntakeDeps["dbQuery"];
    const card = {
      eventId: EVENT_ID,
      cardId: CARD_ID,
      draft: { languageCode: "ta-IN" as const, fullNameEn: "A", fullNameNative: "அ", fields: {} },
      prismConfidence: null,
      flagReasons: ["Missing required field: role"],
    };
    expect(await saveCard(card, db)).toEqual({ cardId: CARD_ID, status: "flagged", sentEarlier: false });
    expect(await saveCard({ ...card, flagReasons: [] }, db)).toEqual({ cardId: CARD_ID, status: "pending", sentEarlier: false });
  });
});

describe("POST /api/doc-intake with the sound later", () => {
  it("sends a signed read-back in place of the audio", async () => {
    mockDb();
    // Without this the second check really calls Sarvam, and a slow answer fails the test.
    mockSecondModel(READING);
    const body = await (await POST(buildRequest({ audioLater: true }))).json();
    expect(sarvam.synthesizeSpeech).not.toHaveBeenCalled();
    expect(body.readBackAudioBase64).toBeNull();
    expect(readReadBack(body.readBackToken)).toMatchObject({ languageCode: "ta-IN", text: body.readBackText });
  });
});
