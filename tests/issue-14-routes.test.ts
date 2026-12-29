import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from "vitest";
import * as sessionModule from "@/lib/auth/session";
import * as poolModule from "@/lib/db/pool";
import { resetRateLimits } from "@/lib/intake/guards";
import { POST as dictateRoster } from "@/app/api/dictate-roster/route";
import { POST as voiceClone } from "@/app/api/voice-clone/route";
import * as participantCards from "@/lib/participant/cards";
import * as participantSession from "@/lib/participant/session";
import { cloneVoiceForCard, type CloneDeps } from "@/lib/voice/clone-voice";

const EVENT_ID = "11111111-1111-4111-8111-111111111111";
const CARD_ID = "22222222-2222-4222-8222-222222222222";
const ORG_ID = "33333333-3333-4333-8333-333333333333";
const OTHER_ORG_ID = "44444444-4444-4444-8444-444444444444";

const RAW = "add two mentors dnyaneshwar patil and thenmozhi selvaraj";
const CLEANED = "Add two mentors: Gyaneshwar Patil and Thenmozhi Selvaraj.";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status });
}

function dbResult(rows: unknown[], rowCount = rows.length) {
  return { rows, rowCount, command: "SELECT", oid: 0, fields: [] } as never;
}

function wav(bytes = 2048, type = "audio/wav"): File {
  return new File([new Uint8Array(bytes)], "clip.wav", { type });
}

function post(
  path: string,
  parts: Record<string, string | File>,
  ip = "203.0.113.7",
  contentLength: string | null = "4096"
): Request {
  const form = new FormData();
  for (const [key, value] of Object.entries(parts)) form.append(key, value);
  const headers: Record<string, string> = { "x-forwarded-for": ip };
  if (contentLength !== null) headers["content-length"] = contentLength;
  return new Request(`http://localhost:3000${path}`, { method: "POST", body: form, headers });
}

function urlsCalled(fetchMock: ReturnType<typeof vi.fn>): string[] {
  return fetchMock.mock.calls.map(([url, init]) => `${(init as RequestInit).method} ${url}`);
}

const originalKey = process.env.SARVAM_API_KEY;
let fetchMock: ReturnType<typeof vi.fn>;
let dbMock: MockInstance<typeof poolModule.dbQuery>;

beforeEach(() => {
  process.env.SARVAM_API_KEY = "test-sarvam-key";
  resetRateLimits();
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
  dbMock = vi.spyOn(poolModule, "dbQuery");
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

afterEach(() => {
  if (originalKey === undefined) delete process.env.SARVAM_API_KEY;
  else process.env.SARVAM_API_KEY = originalKey;
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("POST /api/dictate-roster", () => {
  const parts = () => ({ audio: wav(), eventId: EVENT_ID, languageCode: "mr-IN" });

  function signIn(organiserId = ORG_ID) {
    vi.spyOn(sessionModule, "getAuthenticatedOrganiser").mockResolvedValue({
      organiserId,
      email: "org@example.com",
      name: "Organiser",
      exp: Math.floor(Date.now() / 1000) + 3600,
    });
  }

  function ownEvent() {
    dbMock.mockResolvedValue(
      dbResult([{ organiser_id: ORG_ID, theme_config: { fields: ["name", "college"] } }])
    );
  }

  function sarvamOk(modelContent: string, dictate: object = { transcript: RAW, text: CLEANED }) {
    fetchMock.mockImplementation(async (url: string) =>
      url.endsWith("/v2/dictate")
        ? jsonResponse(dictate)
        : jsonResponse({ choices: [{ message: { content: modelContent } }] })
    );
  }

  it("returns 401 without an organiser session and calls nothing", async () => {
    vi.spyOn(sessionModule, "getAuthenticatedOrganiser").mockResolvedValue(null);
    const res = await dictateRoster(post("/api/dictate-roster", parts()));
    expect(res.status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(dbMock).not.toHaveBeenCalled();
  });

  it("returns 404 for an unknown event and for another organiser's event", async () => {
    signIn();
    dbMock.mockResolvedValueOnce(dbResult([]));
    expect((await dictateRoster(post("/api/dictate-roster", parts()))).status).toBe(404);

    dbMock.mockResolvedValueOnce(dbResult([{ organiser_id: OTHER_ORG_ID, theme_config: {} }]));
    const other = await dictateRoster(post("/api/dictate-roster", parts()));
    expect(other.status).toBe(404);
    expect(await other.json()).toEqual({ error: "Event not found" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns 411 without a numeric Content-Length and 413 when it declares too much", async () => {
    signIn();
    for (const length of [null, "abc", "-5", "12.5"]) {
      const res = await dictateRoster(post("/api/dictate-roster", parts(), "203.0.113.7", length));
      expect(res.status).toBe(411);
    }
    const big = await dictateRoster(
      post("/api/dictate-roster", parts(), "203.0.113.7", String(7 * 1024 * 1024))
    );
    expect(big.status).toBe(413);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(dbMock).not.toHaveBeenCalled();
  });

  it("keeps only the event's fields and caps long values from the model", async () => {
    signIn();
    ownEvent();
    sarvamOk(
      JSON.stringify({
        rows: [
          {
            fullNameEn: "Thenmozhi Selvaraj",
            role: "M".repeat(500),
            fields: { College: "C".repeat(500), isAdmin: "true", status: "valid" },
          },
        ],
      })
    );
    const body = await (await dictateRoster(post("/api/dictate-roster", parts()))).json();
    expect(Object.keys(body.rows[0].fields)).toEqual(["college"]);
    expect(body.rows[0].fields.college).toHaveLength(200);
    expect(body.rows[0].role).toHaveLength(200);
  });

  it("rejects bad input: 415 not multipart, 400 fields, 400 no audio, 413 large, 415 type", async () => {
    signIn();
    const json = new Request("http://localhost:3000/api/dictate-roster", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{}",
    });
    expect((await dictateRoster(json)).status).toBe(415);

    const cases: Array<[Record<string, string | File>, number]> = [
      [{ ...parts(), eventId: "not-a-uuid" }, 400],
      [{ ...parts(), languageCode: "xx-XX" }, 400],
      [{ eventId: EVENT_ID, languageCode: "mr-IN" }, 400],
      [{ ...parts(), audio: wav(5 * 1024 * 1024 + 1) }, 413],
      [{ ...parts(), audio: wav(2048, "application/pdf") }, 415],
    ];
    for (const [body, status] of cases) {
      expect((await dictateRoster(post("/api/dictate-roster", body))).status).toBe(status);
    }
    expect(fetchMock).not.toHaveBeenCalled();
    expect(dbMock).not.toHaveBeenCalled();
  });

  it("returns a draft roster, keeps the raw name spelling and inserts no card", async () => {
    signIn();
    ownEvent();
    sarvamOk(
      JSON.stringify({
        rows: [
          { fullNameEn: "Gyaneshwar Patil", role: "Mentor", fields: {} },
          { fullNameEn: "Thenmozhi Selvaraj", role: "Mentor", fields: {} },
        ],
      })
    );

    const res = await dictateRoster(post("/api/dictate-roster", parts()));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.transcript).toBe(RAW);
    expect(body.cleanedText).toBe(CLEANED);
    expect(body.rows[0]).toMatchObject({ fullNameEn: "Dnyaneshwar Patil", role: "Mentor", needsReview: true });
    expect(body.rows[0].reviewReasons[0]).toContain("Gyaneshwar Patil");
    expect(body.rows[1]).toMatchObject({ fullNameEn: "Thenmozhi Selvaraj", needsReview: false });

    expect(urlsCalled(fetchMock)).toEqual([
      "POST https://api.sarvam.ai/v2/dictate",
      "POST https://api.sarvam.ai/v2/chat/completions",
    ]);
    expect(dbMock).toHaveBeenCalledTimes(1);
    expect(String(dbMock.mock.calls[0][0])).toMatch(/^SELECT/);
  });

  it("asks the model again when its first reply is unusable, and reports dropped rows", async () => {
    signIn();
    ownEvent();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const replies = [
      "",
      JSON.stringify({ rows: [{ fullNameEn: "Thenmozhi Selvaraj", role: "Mentor" }, { role: "Mentor" }] }),
    ];
    fetchMock.mockImplementation(async (url: string) =>
      url.endsWith("/v2/dictate")
        ? jsonResponse({ transcript: RAW, text: CLEANED })
        : jsonResponse({ choices: [{ message: { content: replies.shift() } }] })
    );

    const res = await dictateRoster(post("/api/dictate-roster", parts()));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.rows).toHaveLength(1);
    expect(body.droppedRows).toBe(1);
    expect(urlsCalled(fetchMock)).toEqual([
      "POST https://api.sarvam.ai/v2/dictate",
      "POST https://api.sarvam.ai/v2/chat/completions",
      "POST https://api.sarvam.ai/v2/chat/completions",
    ]);
    expect(warn.mock.calls[0].join(" ")).toContain("reply length 0");
  });

  it("maps a Dictate 413 to AUDIO_REJECTED and a missing key to 503 NOT_CONFIGURED", async () => {
    signIn();
    ownEvent();
    fetchMock.mockResolvedValue(jsonResponse({ error: { code: "invalid_request_error" } }, 413));
    const tooBig = await dictateRoster(post("/api/dictate-roster", parts()));
    expect(tooBig.status).toBe(400);
    expect((await tooBig.json()).code).toBe("AUDIO_REJECTED");

    delete process.env.SARVAM_API_KEY;
    fetchMock.mockClear();
    const unconfigured = await dictateRoster(post("/api/dictate-roster", parts()));
    expect(unconfigured.status).toBe(503);
    expect((await unconfigured.json()).code).toBe("NOT_CONFIGURED");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("sends or-IN to Dictate for an Odia roster", async () => {
    signIn();
    ownEvent();
    sarvamOk('{"rows":[]}');
    await dictateRoster(post("/api/dictate-roster", { ...parts(), languageCode: "od-IN" }));
    const form = (fetchMock.mock.calls[0][1] as RequestInit).body as FormData;
    expect(form.get("language_code")).toBe("or-IN");
  });

  it("names the 30 second limit when Sarvam rejects the clip", async () => {
    signIn();
    ownEvent();
    fetchMock.mockResolvedValue(jsonResponse({ error: { code: "invalid_request_error" } }, 400));
    const res = await dictateRoster(post("/api/dictate-roster", parts()));
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.code).toBe("AUDIO_REJECTED");
    expect(body.error).toContain("30 seconds");
  });

  it("returns 422 on an empty transcript and 502 on malformed model JSON", async () => {
    signIn();
    ownEvent();
    sarvamOk("{}", { transcript: "", text: "" });
    const empty = await dictateRoster(post("/api/dictate-roster", parts()));
    expect(empty.status).toBe(422);
    expect((await empty.json()).code).toBe("EMPTY_TRANSCRIPT");
    expect(fetchMock).toHaveBeenCalledTimes(1);

    sarvamOk("I could not find any names, sorry.");
    const malformed = await dictateRoster(post("/api/dictate-roster", parts()));
    expect(malformed.status).toBe(502);
    expect((await malformed.json()).code).toBe("MODEL_OUTPUT_INVALID");
  });

  it("returns 502 when Sarvam fails and 504 on a timeout", async () => {
    signIn();
    ownEvent();
    fetchMock.mockResolvedValue(jsonResponse({ error: { code: "invalid_api_key_error" } }, 403));
    expect((await dictateRoster(post("/api/dictate-roster", parts()))).status).toBe(502);

    fetchMock.mockRejectedValue(new DOMException("aborted", "AbortError"));
    expect((await dictateRoster(post("/api/dictate-roster", parts()))).status).toBe(504);
  });

  it("rate limits an organiser with 429 and Retry-After", async () => {
    signIn();
    dbMock.mockResolvedValue(dbResult([]));
    for (let i = 0; i < 10; i++) {
      expect((await dictateRoster(post("/api/dictate-roster", parts()))).status).toBe(404);
    }
    const res = await dictateRoster(post("/api/dictate-roster", parts()));
    expect(res.status).toBe(429);
    expect(Number(res.headers.get("Retry-After"))).toBeGreaterThan(0);
  });
});

describe("POST /api/voice-clone", () => {
  const parts = (consent: string | null = "true") => ({
    sample: wav(),
    cardId: CARD_ID,
    ...(consent === null ? {} : { consent }),
  });
  const card = (over: object = {}) => ({
    id: CARD_ID,
    status: "valid",
    language_code: "mr-IN",
    cloned_voice_id: null,
    ...over,
  });
  const created = () =>
    jsonResponse({ status: "success", data: { voice_id: "svc-new", reference_text: "hi" } }, 201);

  // The route is for the badge's owner. These tests are about what happens after that check.
  beforeEach(() => {
    vi.spyOn(participantSession, "currentParticipant").mockResolvedValue({ id: "person-1", email: "r@example.com", name: "Ravi" });
    vi.spyOn(participantCards, "ownsCard").mockResolvedValue(true);
  });

  it("refuses with 403 when consent is missing or not the string true, with no Sarvam or DB call", async () => {
    for (const consent of [null, "", "false", "TRUE", "1", "yes", " true"]) {
      const res = await voiceClone(post("/api/voice-clone", parts(consent)));
      expect(res.status).toBe(403);
      const body = await res.json();
      expect(body.code).toBe("CONSENT_REQUIRED");
      expect(body.error).toContain("consent");
    }
    // Consent is checked before the card id, so a bad id still gets 403.
    const res = await voiceClone(post("/api/voice-clone", { sample: wav(), cardId: "bad" }));
    expect(res.status).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(dbMock).not.toHaveBeenCalled();
  });

  it("returns 411 without a numeric Content-Length and 413 when it declares too much", async () => {
    for (const length of [null, "abc", "-5"]) {
      const res = await voiceClone(post("/api/voice-clone", parts(), "203.0.113.7", length));
      expect(res.status).toBe(411);
    }
    const big = await voiceClone(
      post("/api/voice-clone", parts(), "203.0.113.7", String(7 * 1024 * 1024))
    );
    expect(big.status).toBe(413);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(dbMock).not.toHaveBeenCalled();
  });

  it("refuses OGG and WebM samples and says what to send instead", async () => {
    for (const type of ["audio/ogg", "audio/webm", "video/webm"]) {
      const res = await voiceClone(post("/api/voice-clone", { ...parts(), sample: wav(2048, type) }));
      expect(res.status).toBe(415);
      const message = (await res.json()).error as string;
      for (const word of ["WAV", "MP3", "FLAC", "OPUS", "AAC", "WebM"]) {
        expect(message).toContain(word);
      }
      expect(message).toContain("converted to WAV");
    }
    expect(dbMock).not.toHaveBeenCalled();
  });

  it("rejects bad input: 415 not multipart, 400 card id, 400 no sample, 413 large, 415 type", async () => {
    const json = new Request("http://localhost:3000/api/voice-clone", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: '{"consent":"true"}',
    });
    expect((await voiceClone(json)).status).toBe(415);

    const cases: Array<[Record<string, string | File>, number]> = [
      [{ ...parts(), cardId: "not-a-uuid" }, 400],
      [{ cardId: CARD_ID, consent: "true" }, 400],
      [{ ...parts(), sample: wav(5 * 1024 * 1024 + 1) }, 413],
      [{ ...parts(), sample: wav(2048, "audio/webm") }, 415],
    ];
    for (const [body, status] of cases) {
      resetRateLimits();
      expect((await voiceClone(post("/api/voice-clone", body))).status).toBe(status);
    }
    expect(fetchMock).not.toHaveBeenCalled();
    expect(dbMock).not.toHaveBeenCalled();
  });

  it("only lets valid and pending cards take a voice", async () => {
    for (const status of ["flagged", "expired"]) {
      dbMock.mockResolvedValueOnce(dbResult([card({ status })]));
      const res = await voiceClone(post("/api/voice-clone", parts()));
      expect(res.status).toBe(409);
      expect((await res.json()).code).toBe("CARD_NOT_ELIGIBLE");
    }
    expect(fetchMock).not.toHaveBeenCalled();

    dbMock
      .mockResolvedValueOnce(dbResult([card({ status: "pending" })]))
      .mockResolvedValueOnce(dbResult([{ previous: null }]));
    fetchMock.mockResolvedValue(created());
    expect((await voiceClone(post("/api/voice-clone", parts()))).status).toBe(201);
    expect(String(dbMock.mock.calls.at(-1)?.[0])).toContain("status IN ('valid', 'pending')");
  });

  it("returns 503 NOT_CONFIGURED when the Sarvam key is missing", async () => {
    delete process.env.SARVAM_API_KEY;
    dbMock.mockResolvedValueOnce(dbResult([card()]));
    const res = await voiceClone(post("/api/voice-clone", parts()));
    expect(res.status).toBe(503);
    expect((await res.json()).code).toBe("NOT_CONFIGURED");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("cannot dodge the rate limit by typing a different first x-forwarded-for entry", async () => {
    dbMock.mockResolvedValue(dbResult([]));
    for (let i = 0; i < 10; i++) {
      const res = await voiceClone(post("/api/voice-clone", parts(), `10.9.9.${i}, 203.0.113.7`));
      expect(res.status).toBe(404);
    }
    const limited = await voiceClone(post("/api/voice-clone", parts(), "10.9.9.99, 203.0.113.7"));
    expect(limited.status).toBe(429);
  });

  it("returns 404 for an unknown card and 409 for a revoked card, without creating a voice", async () => {
    dbMock.mockResolvedValueOnce(dbResult([]));
    expect((await voiceClone(post("/api/voice-clone", parts()))).status).toBe(404);

    dbMock.mockResolvedValueOnce(dbResult([card({ status: "revoked" })]));
    const revoked = await voiceClone(post("/api/voice-clone", parts()));
    expect(revoked.status).toBe(409);
    expect((await revoked.json()).code).toBe("CARD_REVOKED");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("creates the voice with the card's name and language and stores the id", async () => {
    dbMock
      .mockResolvedValueOnce(dbResult([card()]))
      .mockResolvedValueOnce(dbResult([{ previous: null }]));
    fetchMock.mockResolvedValue(created());

    const res = await voiceClone(post("/api/voice-clone", parts()));
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ cardId: CARD_ID, voiceCloned: true });

    expect(urlsCalled(fetchMock)).toEqual(["POST https://api.sarvam.ai/voices/create"]);
    const form = (fetchMock.mock.calls[0][1] as RequestInit).body as FormData;
    expect(form.get("name")).toBe(`pramaan-card-${CARD_ID}`);
    expect(form.get("language")).toBe("mr-IN");
    const [sql, params] = dbMock.mock.calls[1];
    expect(String(sql)).toContain("SET cloned_voice_id = $1");
    expect(String(sql)).toContain("FOR UPDATE");
    expect(String(sql)).toContain("RETURNING old.previous");
    expect(params).toEqual(["svc-new", CARD_ID]);
  });

  it("deletes the card's older voice after a new one is stored", async () => {
    dbMock
      .mockResolvedValueOnce(dbResult([card()]))
      .mockResolvedValueOnce(dbResult([{ previous: "svc-old" }]));
    fetchMock.mockResolvedValueOnce(created()).mockResolvedValueOnce(jsonResponse({ status: "success" }));

    expect((await voiceClone(post("/api/voice-clone", parts()))).status).toBe(201);
    expect(urlsCalled(fetchMock)[1]).toBe("DELETE https://api.sarvam.ai/voices/delete/svc-old");
  });

  it("passes a Sarvam 422 through with its message so the UI can ask for a new sample", async () => {
    dbMock.mockResolvedValueOnce(dbResult([card()]));
    fetchMock.mockResolvedValue(
      jsonResponse(
        {
          error: {
            code: "VALIDATION_FAILED",
            message: "Reference audio failed quality checks.",
            failure_reasons: ["Clip is shorter than 5 seconds."],
          },
        },
        422
      )
    );

    const res = await voiceClone(post("/api/voice-clone", parts()));
    expect(res.status).toBe(422);
    const body = await res.json();
    expect(body.code).toBe("SAMPLE_REJECTED");
    expect(body.error).toBe("The sample could not be used. Clip is shorter than 5 seconds.");
    expect(dbMock).toHaveBeenCalledTimes(1);
  });

  it("passes on only capped failure reasons, never Sarvam's message or body", async () => {
    dbMock.mockResolvedValueOnce(dbResult([card()]));
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({
          error: {
            code: "VALIDATION_FAILED",
            message: "internal-detail",
            failure_reasons: ["r1", "r2", "r3", "r4", "x".repeat(210), "r6", "r7"],
          },
        }).slice(0, 480),
        { status: 422 }
      )
    );
    const cut = await voiceClone(post("/api/voice-clone", parts()));
    expect(cut.status).toBe(422);
    expect((await cut.json()).error).not.toContain("internal-detail");

    const { SarvamApiError } = await import("@/lib/sarvam");
    const { SarvamVoiceError } = await import("@/lib/sarvam/voices");
    const voices = await import("@/lib/sarvam/voices");
    dbMock.mockResolvedValueOnce(dbResult([card()]));
    vi.spyOn(voices, "createVoice").mockRejectedValueOnce(
      new SarvamVoiceError(
        new SarvamApiError(
          "failed",
          422,
          "/voices/create",
          JSON.stringify({
            error: {
              code: "VALIDATION_FAILED",
              message: "internal-detail",
              failure_reasons: ["r1", "r2", "r3", "r4", "x".repeat(210), "r6", "r7"],
            },
          })
        )
      )
    );
    const res = await voiceClone(post("/api/voice-clone", parts()));
    expect(res.status).toBe(422);
    const message = (await res.json()).error as string;
    expect(message).toBe(`The sample could not be used. r1 r2 r3 r4 ${"x".repeat(200)}`);
  });

  it("returns 502 for a 422 with another code or a body that cannot be read", async () => {
    dbMock.mockResolvedValue(dbResult([card()]));
    const bodies = [
      JSON.stringify({ error: { code: "INVALID_REQUEST", message: "name is required" } }),
      JSON.stringify({ error: { code: "unprocessable_entity_error", message: "nope" } }),
      "<html>Unprocessable</html>",
    ];
    for (const body of bodies) {
      fetchMock.mockResolvedValueOnce(new Response(body, { status: 422 }));
      const res = await voiceClone(post("/api/voice-clone", parts()));
      expect(res.status).toBe(502);
      const json = await res.json();
      expect(json.code).toBe("SARVAM_ERROR");
      expect(json.error).not.toContain("name is required");
    }
  });

  it("turns 403 TIER_LIMIT_REACHED into 503 with a plain message", async () => {
    dbMock.mockResolvedValueOnce(dbResult([card()]));
    fetchMock.mockResolvedValue(
      jsonResponse({ error: { code: "TIER_LIMIT_REACHED", message: "limit of 50 saved voices" } }, 403)
    );
    const res = await voiceClone(post("/api/voice-clone", parts()));
    expect(res.status).toBe(503);
    const body = await res.json();
    expect(body.code).toBe("VOICE_LIMIT_REACHED");
    expect(body.error).not.toContain("50");
  });

  it("returns 502 for other Sarvam failures and 504 on a timeout", async () => {
    dbMock.mockResolvedValue(dbResult([card()]));
    fetchMock.mockResolvedValue(jsonResponse({ error: { code: "invalid_api_key_error" } }, 401));
    expect((await voiceClone(post("/api/voice-clone", parts()))).status).toBe(502);

    fetchMock.mockRejectedValue(new DOMException("aborted", "AbortError"));
    expect((await voiceClone(post("/api/voice-clone", parts()))).status).toBe(504);
  });

  it("deletes the new voice when the card update throws, so nothing is orphaned", async () => {
    dbMock
      .mockResolvedValueOnce(dbResult([card()]))
      .mockRejectedValueOnce(new Error("connection reset"));
    fetchMock.mockResolvedValueOnce(created()).mockResolvedValueOnce(jsonResponse({ status: "success" }));

    const res = await voiceClone(post("/api/voice-clone", parts()));
    expect(res.status).toBe(500);
    expect((await res.json()).code).toBe("SAVE_FAILED");
    expect(urlsCalled(fetchMock)).toEqual([
      "POST https://api.sarvam.ai/voices/create",
      "DELETE https://api.sarvam.ai/voices/delete/svc-new",
    ]);
  });

  it("still answers SAVE_FAILED when the cleanup delete itself fails", async () => {
    dbMock
      .mockResolvedValueOnce(dbResult([card()]))
      .mockRejectedValueOnce(new Error("connection reset"))
      .mockRejectedValueOnce(new Error("connection reset"));
    fetchMock
      .mockResolvedValueOnce(created())
      .mockResolvedValue(jsonResponse({ error: { code: "internal_server_error" } }, 500));

    const res = await voiceClone(post("/api/voice-clone", parts()));
    expect(res.status).toBe(500);
    expect((await res.json()).code).toBe("SAVE_FAILED");
  });

  it("keeps the voice when the update threw but the card already points at it", async () => {
    dbMock
      .mockResolvedValueOnce(dbResult([card()]))
      .mockRejectedValueOnce(new Error("connection lost after commit"))
      .mockResolvedValueOnce(dbResult([{ status: "valid", cloned_voice_id: "svc-new" }]));
    fetchMock.mockResolvedValue(created());

    const res = await voiceClone(post("/api/voice-clone", parts()));
    expect(res.status).toBe(201);
    expect(urlsCalled(fetchMock)).toEqual(["POST https://api.sarvam.ai/voices/create"]);
  });

  it("deletes the new voice and answers 409 or 404 when the card changed before the update", async () => {
    const cases: Array<[unknown[], number, string]> = [
      [[{ status: "revoked", cloned_voice_id: null }], 409, "CARD_REVOKED"],
      [[{ status: "flagged", cloned_voice_id: null }], 409, "CARD_NOT_ELIGIBLE"],
      [[], 404, "CARD_NOT_FOUND"],
    ];
    for (const [reread, status, code] of cases) {
      fetchMock.mockReset();
      dbMock
        .mockResolvedValueOnce(dbResult([card()]))
        .mockResolvedValueOnce(dbResult([], 0))
        .mockResolvedValueOnce(dbResult(reread));
      fetchMock.mockResolvedValueOnce(created()).mockResolvedValueOnce(new Response(null, { status: 204 }));

      const res = await voiceClone(post("/api/voice-clone", parts()));
      expect(res.status).toBe(status);
      expect((await res.json()).code).toBe(code);
      expect(urlsCalled(fetchMock)[1]).toBe("DELETE https://api.sarvam.ai/voices/delete/svc-new");
    }
  });

  it("still answers 201 when deleting the previous voice fails, and skips it when it is the same id", async () => {
    dbMock
      .mockResolvedValueOnce(dbResult([card()]))
      .mockResolvedValueOnce(dbResult([{ previous: "svc-old" }]));
    fetchMock
      .mockResolvedValueOnce(created())
      .mockResolvedValue(jsonResponse({ error: { code: "internal_server_error" } }, 500));
    expect((await voiceClone(post("/api/voice-clone", parts()))).status).toBe(201);
    expect(urlsCalled(fetchMock)[1]).toBe("DELETE https://api.sarvam.ai/voices/delete/svc-old");

    fetchMock.mockReset();
    dbMock
      .mockResolvedValueOnce(dbResult([card()]))
      .mockResolvedValueOnce(dbResult([{ previous: "svc-new" }]));
    fetchMock.mockResolvedValue(created());
    expect((await voiceClone(post("/api/voice-clone", parts()))).status).toBe(201);
    expect(urlsCalled(fetchMock)).toEqual(["POST https://api.sarvam.ai/voices/create"]);
  });

  it("rate limits per IP whatever card id is sent, before the form is read", async () => {
    dbMock.mockResolvedValue(dbResult([]));
    for (let i = 0; i < 10; i++) {
      const cardId = `22222222-2222-4222-8222-${String(i).padStart(12, "0")}`;
      const res = await voiceClone(post("/api/voice-clone", { ...parts(), cardId }));
      expect(res.status).toBe(404);
    }
    const limited = await voiceClone(
      post("/api/voice-clone", { ...parts(), cardId: "22222222-2222-4222-8222-999999999999" })
    );
    expect(limited.status).toBe(429);
    expect(Number(limited.headers.get("Retry-After"))).toBeGreaterThan(0);

    // The limit comes before the form, so even a request without consent gets 429.
    expect((await voiceClone(post("/api/voice-clone", parts(null)))).status).toBe(429);

    const otherIp = await voiceClone(post("/api/voice-clone", parts(), "198.51.100.9"));
    expect(otherIp.status).toBe(404);
  });
});

describe("cloneVoiceForCard", () => {
  it("deletes the losing voice when two requests for one card overlap", async () => {
    let stored: string | null = null;
    let nextVoice = 0;
    const deleted: string[] = [];
    const releases: Array<() => void> = [];

    const deps: CloneDeps = {
      query: (async (sql: string, params: unknown[] = []) => {
        if (sql.trim().startsWith("SELECT")) {
          return dbResult([
            { id: CARD_ID, status: "valid", language_code: "mr-IN", cloned_voice_id: stored },
          ]);
        }
        const previous = stored;
        stored = params[0] as string;
        return dbResult([{ id: CARD_ID, previous }]);
      }) as CloneDeps["query"],
      create: async () => {
        const voiceId = `svc-${++nextVoice}`;
        await new Promise<void>((resolve) => releases.push(resolve));
        return { voiceId, referenceText: null };
      },
      remove: async (voiceId) => {
        deleted.push(voiceId);
      },
    };

    const input = { cardId: CARD_ID, sample: new Blob(["x"]) };
    const first = cloneVoiceForCard(input, deps);
    const second = cloneVoiceForCard(input, deps);
    // Both requests have read the card (no voice yet) and are waiting on Sarvam.
    await vi.waitFor(() => expect(releases).toHaveLength(2));
    releases.forEach((release) => release());
    await Promise.all([first, second]);

    expect(stored).toBe("svc-2");
    expect(deleted).toEqual(["svc-1"]);
  });
});
