import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as organiserLogin } from "@/app/api/auth/login/route";
import { POST as organiserRegister } from "@/app/api/auth/register/route";
import { PATCH as patchCard } from "@/app/api/cards/[cardId]/route";
import { POST as createEvent } from "@/app/api/events/route";
import { GET as health } from "@/app/api/health/route";
import { POST as voiceClone } from "@/app/api/voice-clone/route";
import { POST as voiceCorrect } from "@/app/api/voice-correct/route";
import * as sessionModule from "@/lib/auth/session";
import { signToken } from "@/lib/auth/signed-token";
import { checkDatabaseHealth, dbQuery } from "@/lib/db/pool";
import { newDraft, signDraft } from "@/lib/intake/draft-token";
import { clientIp, resetRateLimits } from "@/lib/intake/guards";
import { PARTICIPANT_COOKIE } from "@/lib/participant/session";
import { cloneVoiceForCard } from "@/lib/voice/clone-voice";
import nextConfig from "../next.config";

vi.mock("@/lib/db/pool", () => ({ dbQuery: vi.fn(), checkDatabaseHealth: vi.fn() }));
vi.mock("@/lib/voice/clone-voice", async (original) => ({
  ...(await original<typeof import("@/lib/voice/clone-voice")>()),
  cloneVoiceForCard: vi.fn(),
}));
/** The browser in use. */
let jar: Map<string, string>;
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: (name: string) => (jar.has(name) ? { value: jar.get(name) } : undefined) }),
}));

const CARD = "11111111-1111-4111-8111-111111111111";
const EVENT = "22222222-2222-4222-8222-222222222222";
const ORGANISER = "33333333-3333-4333-8333-333333333333";
const FIXED = "Something went wrong. Try again.";
const db = vi.mocked(dbQuery);
const rows = (list: unknown[]) => ({ rows: list, rowCount: list.length }) as never;
const fetchMock = vi.fn();

beforeEach(() => {
  resetRateLimits();
  jar = new Map();
  db.mockReset();
  vi.mocked(cloneVoiceForCard).mockReset();
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const json = (body: unknown, method = "POST") =>
  new Request("http://localhost/", { method, body: JSON.stringify(body), headers: { "x-forwarded-for": "203.0.113.7" } });

function form(parts: Record<string, string | Blob>, headers: Record<string, string> = {}) {
  const body = new FormData();
  for (const [key, value] of Object.entries(parts)) body.append(key, value);
  return new Request("http://localhost/", { method: "POST", body, headers: { "content-length": "4096", ...headers } });
}
const wav = () => new File([new Uint8Array(2048)], "clip.wav", { type: "audio/wav" });

function organiserSignedIn() {
  jar.set(sessionModule.SESSION_COOKIE_NAME, sessionModule.signSessionToken({ organiserId: ORGANISER, email: "o@example.com", name: "Org" }));
}

describe("the address a limit is counted for", () => {
  const ask = (headers: Record<string, string>) => clientIp(new Request("http://localhost/", { headers }));
  const forwarded = "1.1.1.1, 203.0.113.7";

  it("is the one the edge reports, when there is one", () => {
    expect(ask({ "cf-connecting-ip": "198.51.100.4", "x-forwarded-for": forwarded })).toBe("198.51.100.4");
    expect(ask({ "cf-connecting-ip": "2001:db8::8a2e:370:7334", "x-forwarded-for": forwarded })).toBe("2001:db8::8a2e:370:7334");
  });

  it.each(["1.2.3.4, 5.6.7.8", "abc", "", "999.1.1.1", "1.2.3.4x", ":", "1".repeat(200)])(
    "falls back to x-forwarded-for when the edge header is %j",
    (value) => {
      expect(ask({ "cf-connecting-ip": value, "x-forwarded-for": forwarded })).toBe("203.0.113.7");
    }
  );

  it("is unchanged without the edge header", () => {
    expect(ask({ "x-forwarded-for": forwarded })).toBe("203.0.113.7");
    expect(ask({})).toBe("unknown");
  });
});

describe("POST /api/voice-clone", () => {
  const parts = (consent = "true") => ({ sample: wav(), cardId: CARD, consent });
  const signIn = () =>
    jar.set(PARTICIPANT_COOKIE, signToken("participant-session", { id: "person-1", email: "r@example.com", name: "Ravi" }, 3600));
  const ownedBy = (owner: string) =>
    db.mockImplementation((async (_sql: string, [, participant]: string[]) => rows(participant === owner ? [{}] : [])) as never);
  const untouched = () => {
    expect(cloneVoiceForCard).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  };

  it("refuses a visitor who is not logged in", async () => {
    const response = await voiceClone(form(parts()));
    expect(response.status).toBe(401);
    expect(db).not.toHaveBeenCalled();
    untouched();
  });

  it("refuses a request sent from another website", async () => {
    signIn();
    expect((await voiceClone(form(parts(), { "sec-fetch-site": "cross-site" }))).status).toBe(403);
    untouched();
  });

  it("answers 404 for a badge saved in another account", async () => {
    signIn();
    ownedBy("person-2");
    const response = await voiceClone(form(parts()));
    expect(response.status).toBe(404);
    expect((await response.json()).code).toBe("CARD_NOT_FOUND");
    untouched();
  });

  it("clones for the owner, and only with consent", async () => {
    signIn();
    ownedBy("person-1");
    const refused = await voiceClone(form(parts("yes")));
    expect(refused.status).toBe(403);
    expect((await refused.json()).code).toBe("CONSENT_REQUIRED");
    expect(db).not.toHaveBeenCalled();
    untouched();

    vi.mocked(cloneVoiceForCard).mockResolvedValue({ cardId: CARD } as never);
    const response = await voiceClone(form(parts()));
    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ cardId: CARD, voiceCloned: true });
    expect(db.mock.calls[0][1]).toEqual([CARD, "person-1"]);
  });
});

describe("organiser login and sign-up limits", () => {
  const account = { id: ORGANISER, email: "o@example.com", name: "Org", created_at: "2026-01-01" };
  const login = (password: string, email = account.email) => organiserLogin(json({ email, password }));

  beforeEach(() => {
    const password_hash = sessionModule.hashPassword("right password");
    db.mockImplementation((async (_sql: string, [email]: string[]) =>
      rows(email === account.email ? [{ ...account, password_hash }] : [])) as never);
  });

  it("stops guessing at one account after ten wrong passwords", async () => {
    for (let i = 0; i < 9; i++) expect((await login("wrong")).status).toBe(401);
    // A right password is not counted, so it works however often it is used.
    for (let i = 0; i < 3; i++) expect((await login("right password")).status).toBe(200);
    expect((await login("wrong", "O@Example.com")).status).toBe(401);
    const locked = await login("wrong");
    expect(locked.status).toBe(429);
    expect(Number(locked.headers.get("retry-after"))).toBeGreaterThan(0);
    expect((await locked.json()).error).toEqual(expect.any(String));
  });

  it("checks a password and gives the same answer when there is no account", async () => {
    const verify = vi.spyOn(sessionModule, "verifyPassword");
    const missing = await login("wrong", "nobody@example.com");
    expect(verify).toHaveBeenCalledTimes(1);
    expect(verify.mock.calls[0][1]).toMatch(/^[0-9a-f]{32}:[0-9a-f]{128}$/);
    const wrong = await login("wrong");
    expect(missing.status).toBe(401);
    expect(await missing.json()).toEqual(await wrong.json());
  });

  it("limits how many accounts one address can ask for in a minute", async () => {
    for (let i = 0; i < 20; i++) expect((await organiserRegister(json({}))).status).toBe(400);
    const limited = await organiserRegister(json({}));
    expect(limited.status).toBe(429);
    expect(limited.headers.get("retry-after")).not.toBeNull();
  });
});

describe("security headers", () => {
  it("are sent for every path, and the art cache rule is kept", async () => {
    const rules = await nextConfig.headers!();
    const all = Object.fromEntries(rules.find(({ source }) => source === "/:path*")!.headers.map(({ key, value }) => [key, value]));
    expect(all).toEqual({
      "X-Frame-Options": "DENY",
      "Content-Security-Policy": "frame-ancestors 'none'",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "strict-origin-when-cross-origin",
      "Strict-Transport-Security": "max-age=31536000",
      "Permissions-Policy": "microphone=(self), camera=(self), geolocation=()",
    });
    expect(rules.some(({ headers }) => headers.some(({ key }) => key === "Cache-Control"))).toBe(true);
    expect(nextConfig.poweredByHeader).toBe(false);
  });
});

describe("bad input and database failures", () => {
  const organiser = { email: "o@example.com", name: "Org", password: "a long password" };
  const event = { name: "Tech Fest", prompt: "A blue badge for mentors", themeConfig: { primaryColor: "#112233", accentColor: "#445566", badgeStyle: "modern", fields: ["name"] } };
  const patch = (body: unknown) => patchCard(json(body, "PATCH"), { params: Promise.resolve({ cardId: CARD }) });
  const broken = () => db.mockRejectedValue(new Error('invalid byte sequence for encoding "UTF8": 0x00'));

  async function expectFixed500(response: Response) {
    expect(response.status).toBe(500);
    expect((await response.json()).error).toBe(FIXED);
    expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain("UTF8");
  }

  it("refuses hidden characters before they reach the database", async () => {
    organiserSignedIn();
    expect((await organiserRegister(json({ ...organiser, name: "Or\u0000g" }))).status).toBe(400);
    for (const bad of [{ name: "Tech\u0000Fest" }, { hashtag: "#a\u0000b" }, { socialHandles: "@a\u0007b" }, { prompt: "A blue\u0000 badge" }]) {
      expect((await createEvent(json({ ...event, ...bad }))).status).toBe(400);
    }
    expect((await patch({ action: "flag", reason: "a\u0000b" })).status).toBe(400);
    expect(db).not.toHaveBeenCalled();
  });

  it("still takes an event prompt written on several lines", async () => {
    organiserSignedIn();
    db.mockResolvedValue(rows([{ id: EVENT, name: event.name }]));
    expect((await createEvent(json({ ...event, prompt: "A blue badge\nfor mentors" }))).status).toBe(201);
  });

  it("answers a database failure with a fixed message", async () => {
    organiserSignedIn();
    broken();
    await expectFixed500(await organiserRegister(json(organiser)));
    await expectFixed500(await organiserLogin(json(organiser)));
    await expectFixed500(await createEvent(json(event)));
    await expectFixed500(await patch({ action: "approve" }));
  });

  it("answers 400 when the typed changes of a correction are not JSON", async () => {
    const draft = { languageCode: "hi-IN" as const, fullNameEn: "Aarav", fullNameNative: "आरव", fields: {} };
    const response = await voiceCorrect(
      form({
        audio: wav(),
        eventId: EVENT,
        languageCode: "hi-IN",
        draftToken: signDraft(newDraft({ eventId: EVENT, source: "voice", draft })),
        edits: "{oops",
      })
    );
    expect(response.status).toBe(400);
    expect((await response.json()).code).toBe("BAD_EDITS");
  });

  it("does not show why the database is down", async () => {
    vi.mocked(checkDatabaseHealth).mockResolvedValue({ status: "error", latencyMs: 3, error: "password authentication failed for user pramaan" });
    const response = await health();
    expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({ status: "unhealthy", database: "error", error: "unavailable" });
  });
});
