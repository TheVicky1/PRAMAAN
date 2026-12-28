import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET as organiserMe } from "@/app/api/auth/me/route";
import { GET as list, POST as save } from "@/app/api/participant/cards/route";
import { POST as login } from "@/app/api/participant/login/route";
import { POST as logout } from "@/app/api/participant/logout/route";
import { GET as me } from "@/app/api/participant/me/route";
import { POST as register } from "@/app/api/participant/register/route";
import { SESSION_COOKIE_NAME, signSessionToken } from "@/lib/auth/session";
import { signToken } from "@/lib/auth/signed-token";
import { dbQuery } from "@/lib/db/pool";
import { newDraft, signDraft } from "@/lib/intake/draft-token";
import { resetRateLimits } from "@/lib/intake/guards";
import { readClaim, signClaim } from "@/lib/participant/claim";
import { PARTICIPANT_COOKIE } from "@/lib/participant/session";

vi.mock("@/lib/db/pool", () => ({ dbQuery: vi.fn() }));
/** The phone in use. */
let jar: Map<string, string>;
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: (name: string) => (jar.has(name) ? { value: jar.get(name) } : undefined) }),
}));

const CARD = "11111111-1111-4111-8111-111111111111";
const OTHER_CARD = "22222222-2222-4222-8222-222222222222";
const DAY = 24 * 60 * 60 * 1000;
const db = vi.mocked(dbQuery);
let people: { id: string; email: string; name: string; password_hash: string }[];
/** Card ID to its owner. */
let owners: Map<string, string | null>;

beforeEach(() => {
  resetRateLimits();
  vi.spyOn(console, "error").mockImplementation(() => {});
  jar = new Map();
  people = [];
  owners = new Map([[CARD, null]]);
  db.mockImplementation((async (sql: string, [first, second, third]: string[]) => {
    if (sql.startsWith("INSERT INTO participants")) {
      if (people.some(({ email }) => email === first)) return { rows: [] };
      const person = { id: `person-${people.length + 1}`, email: first, name: second, password_hash: third };
      people.push(person);
      return { rows: [{ id: person.id, email: first, name: second }] };
    }
    if (sql.includes("FROM participants")) return { rows: people.filter(({ email }) => email === first) };
    if (sql.startsWith("UPDATE cards")) {
      const free = owners.has(first) && [null, second].includes(owners.get(first)!);
      if (free) owners.set(first, second);
      return { rows: free ? [{ id: first }] : [] };
    }
    if (sql.startsWith("SELECT 1 FROM cards")) return { rows: owners.has(first) ? [{}] : [] };
    if (sql.includes("c.participant_id = $1")) return { rows: [...owners].filter(([, owner]) => owner === first).map(([cardId]) => ({ cardId })) };
    throw new Error(`unexpected query: ${sql}`);
  }) as never);
});
afterEach(() => vi.restoreAllMocks());

const post = (body: unknown, headers: Record<string, string> = {}) =>
  new Request("http://localhost/", { method: "POST", body: typeof body === "string" ? body : JSON.stringify(body), headers });

/** Keeps the cookie, like a phone does. */
async function keep(response: Response) {
  const [pair] = (response.headers.get("set-cookie") ?? "").split(";");
  const at = pair.indexOf("=");
  if (at > 0) jar.set(pair.slice(0, at), decodeURIComponent(pair.slice(at + 1)));
  return response;
}
const ravi = { name: "Ravi", email: "ravi@example.com", password: "a long password" };
const signUp = async (extra = {}) => keep(await register(post({ ...ravi, ...extra })));
const claim = (claimToken: string) => save(post({ claimToken }));
const newPhone = () => void (jar = new Map());

describe("making an account", () => {
  it("logs the person in and never returns the password", async () => {
    const response = await signUp({ email: " Ravi@Example.com " });
    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ participant: { id: "person-1", email: ravi.email, name: "Ravi" } });
    expect(response.headers.get("set-cookie")).toMatch(/^pramaan_participant=.*HttpOnly; SameSite=lax/i);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(people[0].password_hash).not.toContain(ravi.password);
    expect(await (await me()).json()).toEqual({ participant: { id: "person-1", email: ravi.email, name: "Ravi" } });
  });

  it("refuses an email that has an account", async () => {
    await signUp();
    const response = await signUp({ email: "RAVI@example.com" });
    expect(response.status).toBe(409);
    expect(response.headers.get("set-cookie")).toBeNull();
  });

  it.each([
    ["no JSON", "nope", "Send the details as JSON."],
    ["no name", { ...ravi, name: " " }, "Enter your name."],
    ["a name with a hidden character", { ...ravi, name: "Ra\u0000vi" }, "Enter your name."],
    ["a bad email", { ...ravi, email: "ravi" }, "Enter a valid email address."],
    ["a short password", { ...ravi, password: "1234567" }, "Use a password of 8 to 128 characters."],
    ["a missing password", { name: "Ravi", email: ravi.email }, "Use a password of 8 to 128 characters."],
  ])("refuses %s", async (_, body, error) => {
    const response = await register(post(body));
    expect(response.status).toBe(400);
    expect((await response.json()).error).toBe(error);
  });

  it("does not show or log a database error", async () => {
    db.mockRejectedValueOnce(new Error("ravi@example.com broke"));
    const response = await signUp();
    expect(response.status).toBe(500);
    expect(await response.text()).not.toContain("ravi@");
    expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain("ravi@");
  });
});

describe("logging in and out", () => {
  it("works on another phone", async () => {
    await signUp();
    newPhone();
    expect((await me()).status).toBe(401);
    expect((await keep(await login(post({ ...ravi, email: "RAVI@example.com" })))).status).toBe(200);
    expect((await me()).status).toBe(200);
  });

  it("gives the same answer for a wrong password and an unknown email", async () => {
    await signUp();
    const wrong = await login(post({ ...ravi, password: "wrong password" }));
    const unknown = await login(post({ ...ravi, email: "nobody@example.com" }));
    expect([wrong.status, unknown.status]).toEqual([401, 401]);
    expect(await wrong.text()).toBe(await unknown.text());
    expect(wrong.headers.get("set-cookie")).toBeNull();
  });

  it("clears the cookie", async () => {
    await signUp();
    const response = await logout(post({}));
    expect(await response.json()).toEqual({ ok: true });
    expect(response.headers.get("set-cookie")).toMatch(/^pramaan_participant=;.*Max-Age=0/i);
  });

  it("stops wrong passwords for one account from many addresses", async () => {
    await signUp();
    const tries = (n: number) => login(post({ ...ravi, password: "wrong" }, { "x-forwarded-for": `10.0.0.${n}` }));
    for (let n = 0; n < 10; n++) expect((await tries(n)).status).toBe(401);
    const response = await tries(11);
    expect(response.status).toBe(429);
    expect(Number(response.headers.get("retry-after"))).toBeGreaterThan(0);
  });

  it("does not count a correct password", async () => {
    await signUp();
    for (let n = 0; n < 15; n++) expect((await login(post(ravi))).status).toBe(200);
  });

  it("limits each address", async () => {
    const statuses: number[] = [];
    for (let n = 0; n < 31; n++) statuses.push((await login(post({ ...ravi, email: `p${n}@example.com` }))).status);
    expect(statuses.lastIndexOf(401)).toBe(29);
    expect(statuses[30]).toBe(429);
    for (let n = 0; n < 20; n++) await register(post({}));
    expect((await register(post(ravi))).status).toBe(429);
  });

  it("refuses requests sent by another website", async () => {
    await signUp();
    for (const site of ["cross-site", "same-site"]) {
      const headers = { "sec-fetch-site": site };
      expect((await login(post(ravi, headers))).status).toBe(403);
      expect((await register(post(ravi, headers))).status).toBe(403);
      expect((await logout(post({}, headers))).status).toBe(403);
      expect((await save(post({ claimToken: signClaim(CARD) }, headers))).status).toBe(403);
    }
    expect((await login(post(ravi, { "sec-fetch-site": "same-origin" }))).status).toBe(200);
  });
});

describe("the two logins", () => {
  const organiser = signSessionToken({ organiserId: "o", email: "o@example.com", name: "Org" });

  it("an organiser is not a participant, even in the other cookie", async () => {
    jar.set(SESSION_COOKIE_NAME, organiser);
    jar.set(PARTICIPANT_COOKIE, organiser);
    expect((await organiserMe()).status).toBe(200);
    for (const response of [await me(), await list(), await claim(signClaim(CARD))]) expect(response.status).toBe(401);
  });

  it("a participant is not an organiser, even in the other cookie", async () => {
    await signUp();
    const token = jar.get(PARTICIPANT_COOKIE)!;
    // Organiser tokens are signed without a kind, so the kind is also tried as part of the token.
    for (const value of [token, `participant-session:${token}`]) {
      jar.set(SESSION_COOKIE_NAME, value);
      expect((await organiserMe()).status).toBe(401);
    }
  });

  it("refuses an expired or changed login", async () => {
    await signUp();
    const good = jar.get(PARTICIPANT_COOKIE)!;
    jar.set(PARTICIPANT_COOKIE, `x${good}`);
    expect((await me()).status).toBe(401);
    jar.set(PARTICIPANT_COOKIE, signToken("participant-session", { id: "person-1" }, 60, Date.now() - DAY));
    expect((await me()).status).toBe(401);
  });
});

describe("saving a badge", () => {
  it("puts it in the account, on every phone", async () => {
    await signUp();
    const response = await claim(signClaim(CARD));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ cardId: CARD });
    expect((await claim(signClaim(CARD))).status).toBe(200);
    newPhone();
    await keep(await login(post(ravi)));
    expect(await (await list()).json()).toEqual({ cards: [{ cardId: CARD }] });
  });

  it("never gives it to a second person", async () => {
    await signUp();
    await claim(signClaim(CARD));
    newPhone();
    await signUp({ email: "someone@example.com" });
    expect((await claim(signClaim(CARD))).status).toBe(409);
    expect(await (await list()).json()).toEqual({ cards: [] });
    expect(owners.get(CARD)).toBe("person-1");
  });

  it("needs the claim token, not the card ID or another token", async () => {
    await signUp();
    const draft = newDraft({ eventId: CARD, source: "voice", draft: { languageCode: "hi-IN", fullNameEn: "R", fullNameNative: "र", fields: {} } });
    const [body, signature] = signClaim(CARD).split(".");
    const forged = `${Buffer.from(JSON.stringify({ cardId: OTHER_CARD, exp: 9e9 })).toString("base64url")}.${signature}`;
    for (const token of [CARD, signDraft(draft), jar.get(PARTICIPANT_COOKIE)!, forged, body]) {
      expect((await claim(token)).status).toBe(400);
    }
    expect((await save(post({ cardId: CARD }))).status).toBe(400);
    expect(owners.get(CARD)).toBeNull();
  });

  it("works for 90 days", () => {
    const now = Date.now();
    expect(readClaim(signClaim(CARD, now), now + 89 * DAY)).toBe(CARD);
    expect(readClaim(signClaim(CARD, now), now + 91 * DAY)).toBeNull();
  });

  it("says when the badge is gone, or the account is", async () => {
    await signUp();
    expect((await claim(signClaim(OTHER_CARD))).status).toBe(404);
    db.mockRejectedValueOnce(Object.assign(new Error("fk"), { code: "23503" }));
    expect((await claim(signClaim(CARD))).status).toBe(401);
  });

  it("needs a login", async () => {
    expect((await claim(signClaim(CARD))).status).toBe(401);
    expect((await list()).status).toBe(401);
  });
});
