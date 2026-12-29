import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AuthPanel } from "@/components/organiser/AuthPanel";
import { MyBadges } from "@/components/participant/MyBadges";
import { SaveBadge } from "@/components/participant/SaveBadge";
import { canSave, claims, saveFromPhone } from "@/components/participant/claims";
import { saveLink } from "@/components/participant/links";
import { listBadges, register, saveBadge, signIn, signOut, whoAmI, type MyBadge } from "@/components/participant/participant-api";
import type { CardStatus } from "@/types/pramaan";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn(), replace: vi.fn() }) }));

const MINE = "22222222-2222-4222-8222-222222222222";
const FRIENDS = "33333333-3333-4333-8333-333333333333";
const signal = new AbortController().signal;
const participant = { id: "p1", email: "asha@example.com", name: "Asha" };

const answer = (status: number, body: unknown = {}, headers?: Record<string, string>) => {
  const fetch = vi.fn(async (path: string, init?: RequestInit) => {
    void [path, init];
    return new Response(body === null ? null : JSON.stringify(body), { status, headers });
  });
  vi.stubGlobal("fetch", fetch);
  return fetch;
};

let kept: Map<string, string>;
beforeEach(() => {
  kept = new Map();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => kept.set(key, value),
    removeItem: (key: string) => kept.delete(key),
  });
});
afterEach(() => vi.unstubAllGlobals());

describe("participant requests", () => {
  it("follow the contract in #73", async () => {
    let fetch = answer(201, { participant });
    expect(await register({ name: "Asha", email: "a@b.in", password: "12345678" }, signal)).toEqual(participant);
    expect(fetch.mock.calls[0][0]).toBe("/api/participant/register");
    expect(fetch.mock.calls[0][1]).toMatchObject({ method: "POST", body: '{"name":"Asha","email":"a@b.in","password":"12345678"}' });

    fetch = answer(200, { participant });
    expect(await signIn({ email: "a@b.in", password: "x" }, signal)).toEqual(participant);
    expect(await whoAmI(signal)).toEqual(participant);
    expect(fetch.mock.calls.map(([path]) => path)).toEqual(["/api/participant/login", "/api/participant/me"]);

    fetch = answer(200, { cards: [], cardId: MINE });
    expect(await listBadges(signal)).toEqual([]);
    await saveBadge("token", signal);
    expect(fetch.mock.calls.map(([path, init]) => [path, init?.method ?? "GET", init?.body])).toEqual([
      ["/api/participant/cards", "GET", undefined],
      ["/api/participant/cards", "POST", '{"claimToken":"token"}'],
    ]);
  });

  it("explain a refusal in our own words and hide server faults", async () => {
    const login = () => signIn({ email: "a@b.in", password: "x" }, signal);
    answer(401, { error: "no such row", code: "X" });
    await expect(login()).rejects.toMatchObject({ message: "The email or password is not right." });
    answer(409, { error: "duplicate key" });
    await expect(register({ name: "A", email: "a@b.in", password: "x" }, signal)).rejects.toMatchObject({ message: "This email already has an account. Sign in instead." });
    answer(500, { error: "relation participants", code: "X" });
    await expect(login()).rejects.toMatchObject({ message: "Something went wrong. Try again." });
  });

  it.each([["30", "30 seconds"], ["900", "15 minutes"], ["86400", "24 hours"]])("say a wait of %s as %s", async (seconds, words) => {
    answer(429, {}, { "Retry-After": seconds });
    await expect(signIn({ email: "a@b.in", password: "x" }, signal)).rejects.toMatchObject({ message: `Too many tries. Try again in ${words}.` });
  });

  it("treat 401 as nobody signed in, and other failures as failures", async () => {
    answer(401);
    expect(await whoAmI(signal)).toBeNull();
    answer(500);
    await expect(whoAmI(signal)).rejects.toMatchObject({ status: 500 });
  });

  it("sign out when the reply has no body", async () => {
    answer(200, null);
    await expect(signOut(signal)).resolves.toBeUndefined();
    // Safari's way of saying the body is empty.
    const json = async () => { throw new DOMException("The string did not match the expected pattern.", "SyntaxError"); };
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, status: 200, headers: new Headers(), json })));
    await expect(signOut(signal)).resolves.toBeUndefined();
    answer(500);
    await expect(signOut(signal)).rejects.toMatchObject({ status: 500 });
  });
});

describe("saving a badge", () => {
  it("sends only the chosen badge, so a friend's stays out of the account", async () => {
    claims.write(MINE, { token: "mine" });
    claims.write(FRIENDS, { token: "friends" });
    const fetch = answer(200, { cardId: MINE });
    await saveFromPhone(MINE, signal);
    expect(fetch.mock.calls.map(([, init]) => init?.body)).toEqual(['{"claimToken":"mine"}']);
    expect(claims.read(MINE)).toBe("saved");
    expect(canSave(FRIENDS)).toBe(true);
    await saveFromPhone(MINE, signal);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it.each([[400, false], [409, false], [401, true], [403, true], [429, true], [500, true]])("after a %s, can it be tried again: %s", async (status, again) => {
    claims.write(MINE, { token: "mine" });
    answer(status);
    await expect(saveFromPhone(MINE, signal)).rejects.toMatchObject({ status });
    expect(canSave(MINE)).toBe(again);
  });

  it("can be tried again after losing the connection", async () => {
    claims.write(MINE, { token: "mine" });
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("offline")));
    await expect(saveFromPhone(MINE, signal)).rejects.toMatchObject({ canRetry: true });
    expect(canSave(MINE)).toBe(true);
  });

  it("copes with blocked storage", () => {
    const blocked = () => { throw new Error("blocked"); };
    vi.stubGlobal("localStorage", { getItem: blocked, setItem: blocked, removeItem: blocked });
    expect(() => claims.write(MINE, { token: "mine" })).not.toThrow();
    // Held until the page is reloaded, so the badge can still be saved.
    expect(claims.read(MINE)).toEqual({ token: "mine" });
    claims.write(MINE, null);
    expect(claims.read(MINE)).toBeNull();
  });

  const box = (claim: Parameters<typeof SaveBadge>[0]["claim"]) =>
    renderToStaticMarkup(h(SaveBadge, { cardId: MINE, claim, justSent: false, onClaim: () => {} }));

  it("offers it without putting the token in the link", () => {
    const html = box({ token: "secret-token" });
    expect(html).toContain(`href="${saveLink(MINE)}"`);
    expect(html).toContain("You can also skip this");
    expect(html).not.toContain("secret-token");
  });

  it("offers nothing for an older badge, and a link to a saved one", () => {
    expect(box(null)).toBe("");
    expect(box("saved")).toContain('href="/app/participant"');
  });
});

describe("My badges", () => {
  const badge = (status: CardStatus, cardId = MINE): MyBadge => ({
    cardId, status, languageCode: "ta-IN", fullNameEn: "Asha Rao", fullNameNative: "ஆஷா ராவ்", fields: { role: "Speaker" },
    event: { id: "11111111-1111-4111-8111-111111111111", name: "Vaigai Hack Night", themeConfig: { primaryColor: "#0b6f67", accentColor: "#ffc72c", badgeStyle: "arch", fields: ["name", "role"] }, logoUrl: null, hashtag: null, socialHandles: null, issuerName: "Meena" },
  });
  const nothing = () => {};
  const page = (badges: MyBadge[], over: Partial<Parameters<typeof MyBadges>[0]> = {}) =>
    renderToStaticMarkup(h(MyBadges, { name: "Asha", badges, origin: "https://p.example", leaving: false, savable: [], onLeave: nothing, onSave: nothing, onSignIn: nothing, ...over }));

  it("lets an approved badge be downloaded and posted", () => {
    const html = page([badge("valid")]);
    for (const text of ["Vaigai Hack Night", "Approved", "Download PDF to print", "Download picture", "QR code to check this card", `href="/app/participant/post/${MINE}"`]) expect(html).toContain(text);
  });

  it.each([["pending", "once Meena approves it"], ["flagged", "once Meena approves it"], ["revoked", "Not valid"], ["expired", "Expired"]] as const)("only explains a %s badge", (status, words) => {
    const html = page([badge(status)]);
    expect(html).toContain(words);
    expect(html).not.toMatch(/Download PDF|QR code|\/post\/|[Ff]lagged/);
  });

  it("lets someone make a post while they wait", () => {
    expect(page([badge("pending")])).toContain(`href="/post?event=${badge("pending").event.id}"`);
    expect(page([badge("revoked")])).not.toContain("/post?event=");
  });

  it("shows one badge in full and the others as closed rows", () => {
    const html = page([badge("valid"), badge("pending", FRIENDS)]);
    expect(html).toContain("Other badges");
    expect(html.match(/Issued by/g)).toHaveLength(1);
    expect(html).toContain('aria-expanded="false"');
    expect(page([badge("valid")])).not.toContain("Other badges");
  });

  it("needs no account for the badges on this phone, and offers one", () => {
    const html = page([badge("valid")], { name: null, savable: [MINE] });
    expect(html).toContain("Made on this phone");
    expect(html).toContain("Save your badge");
    expect(html).not.toMatch(/Signed in as|Sign out|Only on this phone/);
    expect(page([badge("valid")], { savable: [MINE] })).toContain("Save it to your account");
  });

  it("says how to get a badge when there is none", () => {
    expect(page([])).toContain("No badges yet");
    expect(page([])).toContain('href="/participate/demo"');
  });
});

it("keeps the organiser's own words on the shared form", () => {
  const html = renderToStaticMarkup(h(AuthPanel));
  expect(html).toContain("Create events and approve badges.");
  expect(html).not.toContain("Find your badges");
});
