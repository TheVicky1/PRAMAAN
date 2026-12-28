import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as confirm } from "@/app/api/cards/confirm/route";
import { POST as voiceCorrect } from "@/app/api/voice-correct/route";
import { signSessionToken, verifySessionToken } from "@/lib/auth/session";
import { dbQuery } from "@/lib/db/pool";
import { applyEdits } from "@/lib/intake/confirm";
import { afterVoiceCorrection, newDraft, readDraft, signDraft, type DraftPayload } from "@/lib/intake/draft-token";
import { resetRateLimits } from "@/lib/intake/guards";
import type { ConfirmCardRequest } from "@/types/pramaan";

vi.mock("@/lib/db/pool", () => ({ dbQuery: vi.fn() }));

const EVENT_ID = "11111111-1111-4111-8111-111111111111";
const OTHER_EVENT = "33333333-3333-4333-8333-333333333333";

const signed = (extra: Partial<DraftPayload> = {}): DraftPayload => ({
  ...newDraft({
    eventId: EVENT_ID,
    source: "voice",
    draft: {
      languageCode: "ta-IN",
      fullNameEn: "Kartik Rao",
      fullNameNative: "கார்த்திக் ராவ்",
      fields: { college: "IIT Madras", role: "Mentor" },
    },
  }),
  ...extra,
});

/** A database that keeps cards by id, like the real one. */
let cards: Map<string, unknown[]>;
let eventExists: boolean;
const db = vi.mocked(dbQuery);

beforeEach(() => {
  resetRateLimits();
  cards = new Map();
  eventExists = true;
  db.mockImplementation((async (sql: string, params: unknown[] = []) => {
    if (sql.includes("FROM events")) {
      return { rows: eventExists ? [{ name: "Fest", hashtag: null, social_handles: null, theme_config: { fields: ["name", "college", "role"] } }] : [] };
    }
    const id = String(params[0]);
    if (sql.startsWith("INSERT")) {
      if (cards.has(id)) return { rows: [] };
      cards.set(id, params);
    }
    const row = cards.get(id) ?? [];
    return { rows: [{ status: row[2], full_name_en: row[4], full_name_native: row[5], fields: JSON.parse(String(row[6])) }] };
  }) as never);
});
afterEach(() => vi.clearAllMocks());

function send(body: Partial<ConfirmCardRequest> | string) {
  const text = typeof body === "string" ? body : JSON.stringify({ eventId: EVENT_ID, ...body });
  return confirm(new Request("http://localhost/api/cards/confirm", { method: "POST", body: text, headers: { "content-length": String(Buffer.byteLength(text)) } }));
}
const reasons = () => JSON.parse(String([...cards.values()][0][8])) as string[];

describe("draft token", () => {
  it("comes back exactly as it was signed", () => {
    const draft = signed({ flagReasons: ["check"], prismConfidence: 0.5 });
    expect(readDraft(signDraft(draft))).toEqual(draft);
  });

  it("is refused when changed, expired or not a draft", () => {
    const token = signDraft(signed());
    const [body, signature] = token.split(".");
    const forged = Buffer.from(Buffer.from(body, "base64url").toString().replace("Kartik", "Someone")).toString("base64url");
    expect(readDraft(`${forged}.${signature}`)).toBeNull();
    expect(readDraft(signDraft(signed(), Date.now() - 3 * 60 * 60 * 1000))).toBeNull();
    for (const bad of ["", ".", "a.b", `${token}.x`]) expect(readDraft(bad)).toBeNull();
  });

  it("can't be swapped with an organiser session", () => {
    expect(readDraft(signSessionToken({ organiserId: "o", email: "e@example.com", name: "n" }))).toBeNull();
    expect(verifySessionToken(signDraft(signed()))).toBeNull();
  });
});

describe("POST /api/cards/confirm", () => {
  it("saves a complete draft as pending", async () => {
    const draft = signed();
    const res = await send({ draftToken: signDraft(draft) });
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ cardId: draft.cardId, status: "pending", sentEarlier: false, claimToken: expect.any(String) });
    expect(reasons()).toEqual([]);
  });

  it("saves one card when it is confirmed twice, even after a correction", async () => {
    const draft = signed();
    const corrected = afterVoiceCorrection(draft, { ...draft.draft, fields: { college: "IIT Delhi", role: "Mentor" } });
    const sent = [draft, draft, corrected].map(async (one) => (await send({ draftToken: signDraft(one) })).json());
    const saved = { cardId: draft.cardId, status: "pending", sentEarlier: false, claimToken: expect.any(String) };
    // The change came too late, and the holder is told so.
    expect(await Promise.all(sent)).toEqual([saved, saved, { ...saved, sentEarlier: true, claimToken: expect.any(String) }]);
    expect(cards.size).toBe(1);
    expect(JSON.parse(String([...cards.values()][0][6])).college).toBe("IIT Madras");
  });

  it("keeps the warnings and the match score from a document", async () => {
    await send({ draftToken: signDraft(signed({ source: "document", prismConfidence: 0.54, flagReasons: ["Names differ"] })) });
    const [row] = cards.values();
    expect([row[2], row[7]]).toEqual(["flagged", 0.54]);
    expect(reasons()).toEqual(["Names differ"]);
  });

  it("flags missing details and typed changes", async () => {
    const draft = signed({ prismConfidence: 0.9, source: "document" });
    draft.draft.fields = { college: "IIT Madras" };
    const res = await send({ draftToken: signDraft(draft), edits: { fullNameNative: "கார்திக் ராவ்", fields: { college: "IIT Delhi", isAdmin: "yes" } } });
    expect((await res.json()).status).toBe("flagged");
    expect(reasons()).toEqual([
      'Name was typed by the participant as "Kartik Rao" / "கார்திக் ராவ்", it was "Kartik Rao" / "கார்த்திக் ராவ்"',
      'college was typed by the participant as "IIT Delhi"',
      "Missing required field: role",
    ]);
    const [row] = cards.values();
    expect(JSON.parse(String(row[6]))).toEqual({ college: "IIT Delhi" });
    expect(row[7]).toBeNull();
  });

  it("drops an old missing note once the detail is given", async () => {
    await send({ draftToken: signDraft(signed({ source: "document", flagReasons: ["Missing required field: role"] })) });
    expect(reasons()).toEqual([]);
  });

  it("flags a missing native name and government ID words", async () => {
    const draft = signed();
    draft.draft.fullNameNative = "";
    await send({ draftToken: signDraft(draft), edits: { fields: { role: "Aadhaar holder" } } });
    expect(reasons()).toEqual([
      'role was typed by the participant as "Aadhaar holder"',
      "Native script name could not be generated, English name is shown instead",
      'The details mention a government ID ("Aadhaar")',
    ]);
  });

  it("does not shorten a long detail that was not typed", async () => {
    const draft = signed();
    draft.draft.fields.college = "a".repeat(200);
    expect((await (await send({ draftToken: signDraft(draft) })).json()).status).toBe("pending");
  });

  it("does not flag edits that change nothing", async () => {
    const draft = signed();
    const { fullNameEn, fullNameNative, fields } = draft.draft;
    expect((await (await send({ draftToken: signDraft(draft), edits: { fullNameEn, fullNameNative, fields } })).json()).status).toBe("pending");
  });

  it("needs a name in English letters and the second name in the right script", async () => {
    const token = signDraft(signed());
    expect((await (await send({ draftToken: token, edits: { fullNameEn: " " } })).json()).code).toBe("NAME_REQUIRED");
    expect((await (await send({ draftToken: token, edits: { fullNameNative: "कार्तिक" } })).json()).code).toBe("WRONG_SCRIPT");
    expect(cards.size).toBe(0);
  });

  it("refuses bad bodies, other events' drafts and deleted events", async () => {
    const token = signDraft(signed());
    expect((await send("{oops")).status).toBe(400);
    expect((await (await send({ draftToken: `${token}x` })).json()).code).toBe("DRAFT_EXPIRED");
    expect((await (await send({ eventId: OTHER_EVENT, draftToken: token })).json()).code).toBe("DRAFT_EXPIRED");
    eventExists = false;
    expect((await send({ draftToken: token })).status).toBe(404);
    expect((await send(`"${"x".repeat(70_000)}"`)).status).toBe(413);
    expect(cards.size).toBe(0);
  });

  it("limits requests and hides database errors", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    db.mockRejectedValueOnce(new Error("relation cards does not exist"));
    const failed = await send({ draftToken: signDraft(signed()) });
    expect(failed.status).toBe(500);
    expect(await failed.text()).not.toContain("relation");
    log.mockRestore();
    for (let i = 0; i < 29; i++) await send("{}");
    const res = await send("{}");
    expect(res.status).toBe(429);
    expect(Number(res.headers.get("Retry-After"))).toBeGreaterThan(0);
  });
});

describe("corrections", () => {
  it("corrects the badge with its typed changes, and the organiser still hears about them", async () => {
    const asked: string[] = [];
    vi.stubEnv("SARVAM_API_KEY", "test-key");
    vi.stubGlobal("fetch", vi.fn(async (url: string, init: RequestInit) => {
      const body = String(init.body);
      const reply = url.endsWith("/speech-to-text") ? { transcript: "my role is Judge" }
        : url.endsWith("/chat/completions") ? (asked.push(body), { choices: [{ message: { content: '{"updates":{"role":"Judge"}}' } }] })
        : url.endsWith("/translate") ? { translated_text: JSON.parse(body).input }
        : { audios: ["UklGRg=="] };
      return new Response(JSON.stringify(reply));
    }));
    const form = new FormData();
    form.append("audio", new File(["x"], "a.webm", { type: "audio/webm" }));
    form.append("eventId", EVENT_ID);
    form.append("languageCode", "ta-IN");
    form.append("draftToken", signDraft(signed()));
    form.append("edits", JSON.stringify({ fullNameEn: "Karthik Rao", fields: { college: "NIT Trichy" } }));
    const body = await (await voiceCorrect(new Request("http://localhost/api/voice-correct", { method: "POST", body: form, headers: { "content-length": "900" } }))).json();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();

    expect(asked[0]).toContain("NIT Trichy");
    expect(body.updatedDraft).toMatchObject({ fullNameEn: "Karthik Rao", fields: { college: "NIT Trichy", role: "Judge" } });
    expect(body.readBackText).toContain("Karthik Rao");
    await send({ draftToken: body.draftToken });
    expect(reasons()).toEqual([
      expect.stringContaining('Name was typed by the participant as "Karthik Rao"'),
      'college was typed by the participant as "NIT Trichy"',
    ]);
  });

  it("leaves a draft without typed changes alone", () => {
    const draft = signed();
    expect(applyEdits(draft, {})).toEqual(draft);
  });

  it("drops the match score and tells the organiser when a document's name changes", () => {
    const before = signed({ source: "document", prismConfidence: 0.95, flagReasons: ["Second model disagreed"] });
    const after = afterVoiceCorrection(before, { ...before.draft, fullNameEn: "Karthik Rao" });
    expect(after).toMatchObject({ cardId: before.cardId, prismConfidence: null });
    expect(after.flagReasons).toEqual([
      "Second model disagreed",
      'Name was changed by voice from "Kartik Rao" to "Karthik Rao" after the document was read',
    ]);
    expect(afterVoiceCorrection(before, before.draft)).toEqual(before);
  });

  it("refuses an expired or foreign token before any speech call", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    for (const draftToken of ["bad", signDraft(signed({ eventId: OTHER_EVENT }))]) {
      const form = new FormData();
      form.append("audio", new File(["x"], "a.webm", { type: "audio/webm" }));
      form.append("eventId", EVENT_ID);
      form.append("languageCode", "ta-IN");
      form.append("draftToken", draftToken);
      const res = await voiceCorrect(new Request("http://localhost/api/voice-correct", { method: "POST", body: form, headers: { "content-length": "900" } }));
      expect((await res.json()).code).toBe("DRAFT_EXPIRED");
    }
    expect(fetchMock).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });
});
