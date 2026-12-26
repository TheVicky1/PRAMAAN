import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db/pool", () => ({ dbQuery: vi.fn() }));

import { GET as getSession } from "@/app/api/voice-agent/session/[...path]/route";
import { GET as getStatus } from "@/app/api/voice-agent/status/route";
import { dbQuery } from "@/lib/db/pool";
import { resetRateLimits } from "@/lib/intake/guards";
import { SUPPORTED_LANGUAGES, type CardStatus } from "@/types/pramaan";

const CARD = "11111111-1111-4111-8111-111111111111";
const KEY = "test-key-not-real";
const fetchMock = vi.fn();

function card(status: CardStatus, language = "hi-IN") {
  vi.mocked(dbQuery).mockResolvedValue({
    rows: [{ status, event_name: "Tech Fest", language_code: language }],
  } as never);
}
const askStatus = (id: string) =>
  getStatus(new Request(`http://localhost/api/voice-agent/status?cardId=${id}`));
const askSession = (headers: Record<string, string> = {}) =>
  getSession(
    new Request("http://localhost/api/voice-agent/session/orgs/x/workspaces/y/apps/other/url", {
      headers: { "x-card-id": CARD, ...headers },
    })
  );
const sarvamGives = (body: unknown, status = 200) =>
  fetchMock.mockImplementation(async () => Response.json(body, { status }));

beforeEach(() => {
  resetRateLimits();
  vi.mocked(dbQuery).mockReset();
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.stubEnv("VOICE_AGENT_API_KEY", KEY);
  vi.stubEnv("VOICE_AGENT_ORG_ID", "org1");
  vi.stubEnv("VOICE_AGENT_WORKSPACE_ID", "ws1");
  vi.stubEnv("VOICE_AGENT_APP_ID", "app1");
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("GET /api/voice-agent/status", () => {
  it.each([
    ["valid", true, /^Yes/, /ask the Tech Fest organiser/],
    ["pending", false, /^Not yet/, /after the organiser approves/],
    ["flagged", false, /^Not yet/, /after the organiser approves/],
    ["revoked", false, /cancelled/, /cannot be used/],
    ["expired", false, /expired/, /cannot be used/],
  ] as const)("answers both questions for a %s card", async (status, approved, approval, pickup) => {
    card(status);
    const body = await (await askStatus(CARD)).json();
    expect(body).toMatchObject({ approved, eventName: "Tech Fest", voiceEnabled: true });
    expect(body.approvalAnswer).toMatch(approval);
    expect(body.pickupAnswer).toMatch(pickup);
  });

  it.each(SUPPORTED_LANGUAGES.map((l) => l.code))("passes on the card language %s", async (code) => {
    card("valid", code);
    expect((await (await askStatus(CARD)).json()).languageCode).toBe(code);
  });

  it("never asks the database for the name or other card fields", async () => {
    card("valid");
    await askStatus(CARD);
    expect(vi.mocked(dbQuery).mock.calls[0][0]).not.toMatch(/full_name|fields|voice_clip/);
  });

  it("says when voice is not set up", async () => {
    vi.stubEnv("VOICE_AGENT_APP_ID", "");
    card("valid");
    expect((await (await askStatus(CARD)).json()).voiceEnabled).toBe(false);
  });

  it("refuses a bad ID and an unknown card", async () => {
    expect((await askStatus("nope")).status).toBe(400);
    vi.mocked(dbQuery).mockResolvedValue({ rows: [] } as never);
    expect((await askStatus(CARD)).status).toBe(404);
  });
});

describe("GET /api/voice-agent/session", () => {
  const link = { url: "wss://apps.sarvam.ai/call?sig=1", reference_id: "r1" };

  it("starts only our own agent and keeps the key on the server", async () => {
    card("valid");
    sarvamGives({ ...link, extra: KEY });
    const response = await askSession({ "x-api-key": "from-browser" });
    const text = await response.text();
    expect(JSON.parse(text)).toEqual(link);
    expect(text).not.toContain(KEY);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(
      "https://apps.sarvam.ai/api/app-runtime/orgs/org1/workspaces/ws1/apps/app1/url?interaction_type=call"
    );
    expect(init.headers).toEqual({ "X-API-Key": KEY });
  });

  it("spends nothing without setup, a real card, or from another site", async () => {
    vi.mocked(dbQuery).mockResolvedValue({ rows: [] } as never);
    expect((await askSession()).status).toBe(404);
    expect((await askSession({ "x-card-id": "nope" })).status).toBe(400);
    expect((await askSession({ "sec-fetch-site": "cross-site" })).status).toBe(403);
    vi.stubEnv("VOICE_AGENT_API_KEY", "");
    expect((await askSession()).status).toBe(503);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("allows five calls an hour for one card, from any address", async () => {
    card("valid");
    sarvamGives(link);
    for (let i = 0; i < 5; i++) {
      expect((await askSession({ "x-forwarded-for": `10.0.0.${i}` })).status).toBe(200);
    }
    const blocked = await askSession({ "x-forwarded-for": "10.0.0.9" });
    expect(blocked.status).toBe(429);
    expect(Number(blocked.headers.get("Retry-After"))).toBeGreaterThan(0);
    expect(fetchMock).toHaveBeenCalledTimes(5);
  });

  it.each([
    ["an error", { error: KEY }, 401],
    ["no link", {}, 200],
    ["a link that is not secure", { url: "http://x", reference_id: "r" }, 200],
  ])("answers 502 when Sarvam gives %s", async (_name, body, status) => {
    card("valid");
    sarvamGives(body, status);
    const response = await askSession();
    expect(response.status).toBe(502);
    expect(await response.text()).not.toContain(KEY);
  });
});
