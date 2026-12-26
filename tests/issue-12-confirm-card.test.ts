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

import { POST as confirm } from "@/app/api/cards/confirm/route";
import { POST as voiceCorrect } from "@/app/api/voice-correct/route";
import { POST as voiceIntake } from "@/app/api/voice-intake/route";
import { signSessionToken, verifySessionToken } from "@/lib/auth/session";
import { dbQuery } from "@/lib/db/pool";
import { DRAFT_TTL_SECONDS, openDraft, sealDraft } from "@/lib/intake/draft-token";
import { resetRateLimits } from "@/lib/intake/guards";
import { resetTranslationCache } from "@/lib/intake/voice-pipeline";
import * as sarvam from "@/lib/sarvam";

const EVENT_ID = "11111111-1111-4111-8111-111111111111";
const OTHER_EVENT = "22222222-2222-4222-8222-222222222222";
const s = vi.mocked(sarvam);
const db = vi.mocked(dbQuery);

const draft = {
  languageCode: "hi-IN" as const,
  fullNameEn: "Aarav Sharma",
  fullNameNative: "आरव शर्मा",
  fields: { college: "IIT Delhi", role: "Mentor" },
};

let cards: Map<string, unknown[]>;
let eventExists: boolean;

beforeEach(() => {
  vi.resetAllMocks();
  vi.useRealTimers();
  resetRateLimits();
  resetTranslationCache();
  vi.spyOn(console, "error").mockImplementation(() => {});
  cards = new Map();
  eventExists = true;
  db.mockImplementation((async (sql: string, params: unknown[]) => {
    if (sql.includes("INSERT INTO cards")) {
      const id = params[0] as string;
      if (cards.has(id)) return { rows: [] };
      cards.set(id, params);
      return { rows: [{ status: params[2] }] };
    }
    if (sql.includes("FROM cards")) return { rows: [{ status: cards.get(params[0] as string)?.[2] }] };
    if (sql.includes("pronunciation_fixes")) return { rows: [] };
    return {
      rows: eventExists
        ? [{ name: "Fest", hashtag: null, social_handles: null, theme_config: { fields: ["name", "college", "role"] } }]
        : [],
    };
  }) as unknown as typeof dbQuery);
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
  s.chatComplete.mockResolvedValue("Proud to be here!");
});

function send(body: unknown): Promise<Response> {
  const text = typeof body === "string" ? body : JSON.stringify(body);
  return confirm(
    new Request("http://localhost/api/cards/confirm", {
      method: "POST",
      body: text,
      headers: { "content-type": "application/json", "content-length": String(Buffer.byteLength(text)) },
    })
  );
}

function voice(path: string, parts: Record<string, string>): Request {
  const form = new FormData();
  form.append("audio", new File([new Uint8Array(64)], "a.webm", { type: "audio/webm" }));
  for (const [key, value] of Object.entries({ eventId: EVENT_ID, languageCode: "hi-IN", ...parts })) form.append(key, value);
  return new Request(`http://localhost/api/${path}`, { method: "POST", body: form, headers: { "content-length": "4096" } });
}

describe("draft token", () => {
  it("gives back what was signed, with a new card id each time", () => {
    const first = openDraft(sealDraft(draft, EVENT_ID))!;
    const second = openDraft(sealDraft(draft, EVENT_ID))!;
    expect(first).toMatchObject({ draft, eventId: EVENT_ID });
    expect(first.cardId).not.toBe(second.cardId);
  });

  it("refuses a changed, cut, or expired token", () => {
    const token = sealDraft(draft, EVENT_ID);
    const [payload, signature] = token.split(".");
    const other = JSON.parse(Buffer.from(payload, "base64url").toString());
    other.draft.fullNameEn = "Someone Else";
    const forged = Buffer.from(JSON.stringify(other)).toString("base64url");
    for (const bad of [`${forged}.${signature}`, payload, `${payload}.`, `${token}x`, `${token}.x`, ""]) {
      expect(openDraft(bad)).toBeNull();
    }
    vi.useFakeTimers({ now: Date.now() + (DRAFT_TTL_SECONDS + 1) * 1000 });
    expect(openDraft(token)).toBeNull();
  });

  it("is never interchangeable with an organiser session", () => {
    expect(verifySessionToken(sealDraft(draft, EVENT_ID))).toBeNull();
    expect(openDraft(signSessionToken({ organiserId: "o", email: "e", name: "n" }))).toBeNull();
  });
});

describe("POST /api/cards/confirm", () => {
  it("saves the draft from voice intake as a pending card", async () => {
    const intake = await (await voiceIntake(voice("voice-intake", {}))).json();
    const response = await send({ eventId: EVENT_ID, draftToken: intake.draftToken });
    expect(response.status).toBe(201);
    const body = await response.json();
    expect(body).toEqual({ cardId: expect.any(String), status: "pending" });
    expect(cards.get(body.cardId)).toEqual([
      body.cardId, EVENT_ID, "pending", "hi-IN", "Aarav Sharma", "आरव शर्मा",
      JSON.stringify({ college: "IIT Delhi", role: "Mentor" }), "[]",
    ]);
  });

  it("makes one card when the button is pressed twice", async () => {
    const draftToken = sealDraft(draft, EVENT_ID);
    const [a, b] = await Promise.all([send({ eventId: EVENT_ID, draftToken }), send({ eventId: EVENT_ID, draftToken })]);
    expect([a.status, b.status].sort()).toEqual([200, 201]);
    expect(await a.json()).toEqual(await b.json());
    expect(cards.size).toBe(1);
  });

  it("flags missing details and a name left in English letters", async () => {
    const draftToken = sealDraft({ ...draft, fullNameNative: "Aarav Sharma", fields: { college: "IIT Delhi" } }, EVENT_ID);
    const { cardId, status } = await (await send({ eventId: EVENT_ID, draftToken })).json();
    expect(status).toBe("flagged");
    expect(JSON.parse(cards.get(cardId)![7] as string)).toEqual([
      "Missing required field: role",
      "The name could not be written in Hindi script",
    ]);
  });

  it("refuses bad tokens, another event, and an event that is gone", async () => {
    const draftToken = sealDraft(draft, EVENT_ID);
    const cases: [unknown, number, string][] = [
      ["{oops", 400, "BAD_REQUEST"],
      [{ eventId: EVENT_ID }, 400, "BAD_REQUEST"],
      [{ eventId: "x", draftToken }, 400, "BAD_REQUEST"],
      [{ eventId: EVENT_ID, draftToken: `${draftToken}x` }, 400, "BAD_DRAFT_TOKEN"],
      [{ eventId: OTHER_EVENT, draftToken }, 400, "BAD_DRAFT_TOKEN"],
    ];
    for (const [body, status, code] of cases) {
      const response = await send(body);
      expect([response.status, (await response.json()).code]).toEqual([status, code]);
    }
    eventExists = false;
    expect((await send({ eventId: EVENT_ID, draftToken })).status).toBe(404);
    expect(cards.size).toBe(0);
  });

  it("needs a declared, small body and has a rate limit", async () => {
    const noLength = new Request("http://localhost/api/cards/confirm", { method: "POST", body: "{}" });
    expect((await confirm(noLength)).status).toBe(411);
    const huge = new Request("http://localhost/api/cards/confirm", { method: "POST", body: "{}", headers: { "content-length": "9000000" } });
    expect((await confirm(huge)).status).toBe(413);
    let last = await send({});
    for (let i = 0; i < 60; i++) last = await send({});
    expect(last.status).toBe(429);
    expect(last.headers.get("Retry-After")).toBeTruthy();
  });

  it("does not show database errors", async () => {
    db.mockRejectedValue(new Error("password authentication failed"));
    const response = await send({ eventId: EVENT_ID, draftToken: sealDraft(draft, EVENT_ID) });
    expect(response.status).toBe(500);
    expect(await response.text()).not.toContain("password");
  });
});

describe("tokens on the voice routes", () => {
  it("gives no token while the name is missing", async () => {
    s.structureFieldsFromSpeech.mockResolvedValue({ fullNameEn: "", fields: {}, missingFields: ["name"], followUpQuestion: null });
    const body = await (await voiceIntake(voice("voice-intake", {}))).json();
    expect(body.draftToken).toBeNull();
  });

  it("corrects the signed draft and signs the result", async () => {
    s.chatComplete.mockResolvedValue('{"updates": {"role": "Judge"}}');
    const lie = JSON.stringify({ ...draft, fullNameEn: "Someone Else" });
    const response = await voiceCorrect(voice("voice-correct", { draftToken: sealDraft(draft, EVENT_ID), cardDraft: lie }));
    const body = await response.json();
    expect(body.updatedDraft).toEqual({ ...draft, fields: { college: "IIT Delhi", role: "Judge" } });
    expect(openDraft(body.draftToken)?.draft).toEqual(body.updatedDraft);
  });

  it("never signs a draft that only came from the browser", async () => {
    s.chatComplete.mockResolvedValue('{"updates": {}}');
    const response = await voiceCorrect(voice("voice-correct", { cardDraft: JSON.stringify({ ...draft, fullNameEn: "Someone Else" }) }));
    expect(response.status).toBe(200);
    expect((await response.json()).draftToken).toBeNull();
  });

  it("refuses a token for another event or language without calling Sarvam", async () => {
    const other = await voiceCorrect(voice("voice-correct", { draftToken: sealDraft(draft, OTHER_EVENT) }));
    expect([other.status, (await other.json()).code]).toEqual([400, "BAD_DRAFT_TOKEN"]);
    const language = await voiceCorrect(voice("voice-correct", { languageCode: "ta-IN", draftToken: sealDraft(draft, EVENT_ID) }));
    expect([language.status, (await language.json()).code]).toEqual([400, "LANGUAGE_MISMATCH"]);
    expect(s.transcribeSpeech).not.toHaveBeenCalled();
  });
});
