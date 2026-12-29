import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const path = vi.hoisted(() => ({ now: "/" }));
const remembered = vi.hoisted(() => ({ me: null as unknown }));
const db = vi.hoisted(() => ({ rows: [] as Record<string, unknown>[] }));
vi.mock("next/navigation", () => ({
  usePathname: () => path.now,
  useRouter: () => ({ refresh: () => undefined, push: () => undefined }),
  notFound: () => { throw new Error("NOT_FOUND"); },
}));
vi.mock("@/lib/db/pool", () => ({ dbQuery: async () => ({ rows: db.rows }) }));
// The server draws every page without a name. Here the phone already knows one.
vi.mock("@/components/app/me", async (original) => ({
  ...(await original<typeof import("@/components/app/me")>()),
  useMe: () => remembered.me,
}));

import VerifyPage from "@/app/verify/[cardId]/page";
import { SiteHeader } from "@/components/app/SiteHeader";
import { me, type Me } from "@/components/app/me";
import { forgetBadge, forgetPhone } from "@/components/participate/forget";
import { savedBadge, savedCaptions } from "@/components/participate/flow";
import { NameBreaks } from "@/components/marketing/NameBreaks";
import { BROKEN_STOPS } from "@/components/marketing/broken-name";
import { Yatra } from "@/components/yatra/Yatra";
import { loadVerifyCard } from "@/lib/events/verify-card";

const EVENT = "11111111-1111-4111-8111-111111111111";
const CARD = "22222222-2222-4222-8222-222222222222";
const ME: Me = { cardId: CARD, status: "pending", languageCode: "hi-IN", fullNameEn: "Aishwarya Mishra", fullNameNative: "ऐश्वर्या मिश्रा", eventId: EVENT, eventName: "Sangam Hackathon" };

const header = (at: string, props = {}) => {
  path.now = at;
  return renderToStaticMarkup(createElement(SiteHeader, props));
};

beforeEach(() => {
  remembered.me = null;
  const kept = new Map<string, string>();
  const local = {
    get length() { return kept.size; },
    key: (index: number) => [...kept.keys()][index] ?? null,
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => void kept.set(key, value),
    removeItem: (key: string) => void kept.delete(key),
  };
  vi.stubGlobal("localStorage", local);
  vi.stubGlobal("window", Object.assign(new EventTarget(), { localStorage: local }));
});
afterEach(() => vi.unstubAllGlobals());

describe("what the phone remembers", () => {
  it("keeps the last badge, follows its status and forgets it", () => {
    me.write(ME);
    me.update(CARD, "valid");
    expect(me.read()).toEqual({ ...ME, status: "valid", news: true });
    me.write(null);
    expect(me.read()).toBeNull();
  });

  it("forgets the badge saved for the event too, or the next person would get it back", () => {
    savedBadge.write(EVENT, CARD);
    savedBadge.write("another-event", "another-card");
    savedCaptions.write(CARD, { english: "Hello", native: "नमस्ते" });
    me.write(ME);
    forgetBadge(EVENT, CARD);
    expect(me.read()).toBeNull();
    expect(savedBadge.read(EVENT)).toBeNull();
    expect(savedCaptions.read(CARD)).toBeNull();
    expect(savedBadge.read("another-event")).toBe("another-card");
  });

  it("forgets the last badge when someone signs out, and is fine with nothing to forget", () => {
    forgetPhone();
    savedBadge.write(EVENT, CARD);
    savedCaptions.write(CARD, { english: "Hello", native: "नमस्ते" });
    me.write(ME);
    forgetPhone();
    expect([me.read(), savedBadge.read(EVENT), savedCaptions.read(CARD)]).toEqual([null, null, null]);
  });

  it("never brings a forgotten badge back, and ignores news about another one", () => {
    me.update(CARD, "valid");
    expect(me.read()).toBeNull();
    me.write(ME);
    me.update("another", null);
    expect(me.read()).toEqual(ME);
  });

  it("ignores broken data and a phone that refuses storage", () => {
    localStorage.setItem("pramaan-me", "{oops");
    expect(me.read()).toBeNull();
    vi.stubGlobal("localStorage", { getItem: () => { throw new Error("blocked"); }, setItem: () => { throw new Error("blocked"); } });
    expect(() => me.write(ME)).not.toThrow();
    expect(me.read()).toBeNull();
  });
});

describe("the header", () => {
  it("hides the menu only while a badge is being made", () => {
    expect(header(`/participate/${EVENT}`)).not.toContain("Make a post");
    expect(header("/yatra")).toContain("Make a post");
    remembered.me = ME;
    expect(header(`/participate/${EVENT}`)).toContain("Make a post");
    expect(header("/participate/33333333-3333-4333-8333-333333333333")).not.toContain("Make a post");
  });

  it("greets the person with one next step", () => {
    remembered.me = ME;
    expect(header("/yatra")).toMatch(/Waiting for approval.*Sangam Hackathon/);
    expect(header("/yatra")).toContain(`href="/participate/${EVENT}"`);
    remembered.me = { ...ME, status: "valid" };
    expect(header("/yatra")).toContain(`href="/app/participant/post/${CARD}"`);
  });

  it("stays quiet for new visitors, organisers and anyone checking a badge", () => {
    expect(header("/yatra")).not.toContain("Not you?");
    remembered.me = ME;
    expect(header("/app/organiser/events/1")).not.toContain("Not you?");
    expect(header(`/verify/${CARD}`, { strip: false })).not.toContain("Aishwarya");
  });
});

describe("the name that breaks on the landing page", () => {
  it("shows the spellings Sarvam really gave, and opens that journey", async () => {
    const { stops } = JSON.parse(readFileSync("public/yatra/jyotsna-deshmukh.json", "utf8")) as { stops: { native: string; english: string }[] };
    expect(BROKEN_STOPS.map(({ native, english }) => ({ native, english }))).toEqual(stops.map(({ native, english }) => ({ native, english })));
    expect(renderToStaticMarkup(createElement(NameBreaks))).toContain('href="/yatra#jyotsna-deshmukh"');
  });
});

describe("one step into the next", () => {
  it("fills in the traveller's name", () => {
    path.now = "/yatra";
    expect(renderToStaticMarkup(createElement(Yatra))).toContain('value=""');
    remembered.me = ME;
    expect(renderToStaticMarkup(createElement(Yatra))).toContain('value="Aishwarya Mishra"');
  });

  const scan = async (status: string) => {
    db.rows = [{ card_id: CARD, event_id: EVENT, status, event_name: "Sangam Hackathon", issuer_name: "Sangam", issued_at: null, language_code: "hi-IN", full_name_en: "Aishwarya Mishra", full_name_native: "ऐश्वर्या मिश्रा", fields: {}, voice_clip_url: null }];
    return renderToStaticMarkup(await VerifyPage({ params: Promise.resolve({ cardId: CARD }) }));
  };

  it("offers a badge after a good scan, without passing on whose badge it was", async () => {
    const html = await scan("valid");
    expect(html).toContain(`href="/participate/${EVENT}"`);
    expect(html).not.toMatch(new RegExp(`href="[^"]*(${CARD}|Aishwarya)`));
  });

  it("offers nothing after a bad scan, and the public record has no event id", async () => {
    expect(await scan("revoked")).not.toContain("Get yours");
    expect(JSON.stringify(await loadVerifyCard(CARD))).not.toContain(EVENT);
  });
});
