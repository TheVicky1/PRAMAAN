import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/sarvam", () => ({
  transcribeSpeech: vi.fn(), structureFieldsFromSpeech: vi.fn(), transliterateName: vi.fn(),
  translateText: vi.fn(), synthesizeSpeech: vi.fn(), chatComplete: vi.fn(),
}));
vi.mock("@/lib/db/pool", () => ({ dbQuery: vi.fn() }));

import { POST } from "@/app/api/name-intake/route";
import { knownLanguage, pickedLanguage } from "@/components/app/language";
import { me, type Me } from "@/components/app/me";
import { forgetBadge, forgetPhone } from "@/components/participate/forget";
import { fromVoice, savedBadge, savedCaptions } from "@/components/participate/flow";
import { claims } from "@/components/participant/claims";
import { postEditor, postStep, postWithBadge } from "@/components/participant/links";
import { phoneBadges, together } from "@/components/participant/phone-badges";
import type { MyBadge } from "@/components/participant/participant-api";
import { newDesign, startHistory } from "@/components/post/design";
import { SpeakStep } from "@/components/participate/SpeakStep";
import { draftKey, firstDraft, forStorage, withoutBadge, type Saved } from "@/components/post/made";
import { WhenStep } from "@/components/post/WhenStep";
import { forgetPosts, giveToBadge, handoffFor, hasPost, onForgotten, readVisit, writeVisit } from "@/components/post/visit-store";
import { dbQuery } from "@/lib/db/pool";
import { readDraft } from "@/lib/intake/draft-token";
import { resetRateLimits } from "@/lib/intake/guards";
import { FROM_POST } from "@/lib/intake/name-intake";
import { isEntirelyInScript } from "@/lib/intake/doc-fields";
import { TEXT_LIMIT, goingPost, readyPost } from "@/lib/post/posts";
import * as sarvam from "@/lib/sarvam";
import { SUPPORTED_LANGUAGES, type VoiceIntakeResponse } from "@/types/pramaan";

const EVENT = "11111111-1111-4111-8111-111111111111";
const CARD = "22222222-2222-4222-8222-222222222222";
const OTHER = "33333333-3333-4333-8333-333333333333";
const ME: Me = { cardId: CARD, status: "pending", languageCode: "ta-IN", fullNameEn: "Kartik Rao", fullNameNative: "கார்த்திக் ராவ்", eventId: EVENT, eventName: "Vaigai" };
const saved = (over: Partial<Saved> = {}): Saved => ({
  step: "finish", language: "ta-IN", said: ["We built it"], question: "", names: [], name: "Kartik Rao", nameNative: "கார்த்திக் ராவ்", eventName: "Vaigai",
  voice: "english", angle: "story", platform: "linkedin",
  drafts: { [draftKey("english", "story")]: firstDraft(readyPost("story", "Vaigai", ["We built it"]), "story", true) }, ...over,
});

/** Works like the browser's own, with key() and length. */
function storage() {
  const kept = new Map<string, string>();
  return {
    get length() { return kept.size; },
    key: (index: number) => [...kept.keys()][index] ?? null,
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => void kept.set(key, value),
    removeItem: (key: string) => void kept.delete(key),
  };
}

beforeEach(() => {
  const [local, session] = [storage(), storage()];
  vi.stubGlobal("localStorage", local);
  vi.stubGlobal("sessionStorage", session);
  vi.stubGlobal("window", Object.assign(new EventTarget(), { localStorage: local, sessionStorage: session }));
  vi.stubGlobal("navigator", { languages: ["en-US"] });
});
afterEach(() => vi.unstubAllGlobals());

const closeTheTab = () => vi.stubGlobal("sessionStorage", storage());

describe("a post made while waiting", () => {
  const mine = { cardId: CARD, eventId: EVENT };

  it("is still there after the tab is closed and the badge is approved", () => {
    me.write(ME);
    writeVisit(mine, saved());
    closeTheTab();
    me.update(CARD, "valid");
    expect(hasPost(CARD, EVENT)).toBe(true);
    expect(readVisit(mine)?.said).toEqual(["We built it"]);
  });

  it("goes away with Not you?, and an open studio is told", () => {
    me.write(ME);
    writeVisit(mine, saved());
    writeVisit({ cardId: CARD, eventId: null }, saved());
    localStorage.setItem(`pramaan-post:${OTHER}:${EVENT}`, "{}");
    const told: (string | null)[] = [];
    onForgotten((cardId) => told.push(cardId));
    forgetBadge(EVENT, CARD);
    expect(told).toEqual([CARD]);
    expect([readVisit(mine), readVisit({ cardId: CARD, eventId: null })]).toEqual([null, null]);
    expect(localStorage.getItem(`pramaan-post:${OTHER}:${EVENT}`)).toBe("{}");
  });

  it("stays on the screen when it was the organiser who removed the badge", () => {
    const told: (string | null)[] = [];
    onForgotten((cardId) => told.push(cardId));
    forgetPosts(CARD, true);
    expect(told).toEqual([]);
  });

  it("is not kept after the tab for someone this phone does not know", () => {
    writeVisit({ cardId: null, eventId: EVENT }, saved());
    // A badge opened from an account on somebody else's phone.
    writeVisit({ cardId: OTHER, eventId: EVENT }, saved());
    expect(localStorage.length).toBe(0);
    closeTheTab();
    expect(readVisit({ cardId: null, eventId: EVENT })).toBeNull();
  });

  it("is never shown to another badge, and does not count before it is written", () => {
    me.write(ME);
    writeVisit(mine, saved());
    expect(hasPost(OTHER, EVENT)).toBe(false);
    writeVisit(mine, forStorage(saved({ step: "choose", drafts: { "english:story": { state: "writing" } } })));
    expect(hasPost(CARD, EVENT)).toBe(false);
  });

  it("leaves nothing behind for the next person, also from an older event or without a badge", () => {
    const OLD = "44444444-4444-4444-8444-444444444444";
    savedBadge.write(OLD, OTHER);
    savedBadge.write(EVENT, CARD);
    savedCaptions.write(OTHER, { english: "Hi", native: "வணக்கம்" });
    claims.write(OTHER, { token: "secret" });
    me.write({ ...ME, cardId: OTHER, eventId: OLD });
    writeVisit({ cardId: OTHER, eventId: OLD }, saved());
    me.write(ME);
    writeVisit(mine, saved());
    writeVisit({ cardId: null, eventId: EVENT }, saved());
    pickedLanguage.write("bn-IN");
    localStorage.setItem("something-else", "kept");
    const told: (string | null)[] = [];
    onForgotten((cardId) => told.push(cardId));
    forgetPhone();
    expect([localStorage.length, localStorage.getItem("something-else"), sessionStorage.length]).toEqual([1, "kept", 0]);
    expect([hasPost(OTHER, OLD), handoffFor(EVENT), claims.read(OTHER), told]).toEqual([false, null, null, [null]]);
  });

  it("clears the tab too when this phone has no badge", () => {
    writeVisit({ cardId: null, eventId: EVENT }, saved());
    pickedLanguage.write("bn-IN");
    forgetPhone();
    expect([handoffFor(EVENT), pickedLanguage.read()]).toEqual([null, null]);
  });

  it.each(['{"name":"X"}', "[]", "7", "{", '{"step":"finish","language":"ta-IN","name":"X","nameNative":"X","said":[],"drafts":{"english:story":{"state":"done"}}}'])("counts %s as nothing saved", (text) => {
    sessionStorage.setItem(`pramaan-post:anyone:${EVENT}`, text);
    expect([readVisit({ cardId: null, eventId: EVENT }), handoffFor(EVENT)]).toEqual([null, null]);
  });

  it("has one next step, in the same words on every page", () => {
    me.write(ME);
    expect(postStep(CARD, EVENT)).toEqual({ href: postEditor(CARD), label: "Make your post" });
    writeVisit(mine, saved());
    expect(postStep(CARD, EVENT)).toEqual({ href: postWithBadge(CARD), label: "Put it on your post" });
    const drafts = { "english:story": { state: "done" as const, own: false, history: startHistory({ text: readyPost("story", "Vaigai", ["Hi"]), design: newDesign("badge") }) } };
    writeVisit(mine, saved({ drafts }));
    expect(postStep(CARD, EVENT)).toEqual({ href: postEditor(CARD), label: "Open your post" });
    // A studio without a badge may not draw one.
    expect(JSON.stringify(withoutBadge(drafts))).not.toContain('"template":"badge"');
  });

  it("works on a phone that refuses storage", () => {
    const blocked = { getItem: () => { throw new Error("blocked"); }, setItem: () => { throw new Error("blocked"); } };
    vi.stubGlobal("localStorage", blocked);
    vi.stubGlobal("sessionStorage", blocked);
    expect(() => writeVisit(mine, saved())).not.toThrow();
    expect([readVisit(mine), hasPost(CARD, EVENT), handoffFor(EVENT)]).toEqual([null, false, null]);
  });
});

describe("a badge that starts from a post", () => {
  it("gets the name from this event's post first, then from a post about any event", () => {
    expect(handoffFor(EVENT)).toBeNull();
    writeVisit({ cardId: null, eventId: null }, saved({ name: "Asha" }));
    expect(handoffFor(EVENT)?.fullNameEn).toBe("Asha");
    writeVisit({ cardId: null, eventId: EVENT }, saved());
    expect(handoffFor(EVENT)).toMatchObject({ fullNameEn: "Kartik Rao", fullNameNative: "கார்த்திக் ராவ்", languageCode: "ta-IN" });
    writeVisit({ cardId: null, eventId: EVENT }, saved({ name: "  " }));
    expect(handoffFor(EVENT)?.fullNameEn).toBe("Asha");
  });

  it("takes the post along once the badge is sent", () => {
    const from = { cardId: null, eventId: EVENT };
    writeVisit(from, saved());
    giveToBadge(from, CARD);
    me.write(ME);
    closeTheTab();
    expect(hasPost(CARD, EVENT)).toBe(true);
    expect(handoffFor(EVENT)).toBeNull();
  });
});

describe("the badges on this phone", () => {
  it("are found without an account, and one that was removed is left out", async () => {
    savedBadge.write(EVENT, CARD);
    savedBadge.write(OTHER, OTHER);
    vi.stubGlobal("fetch", vi.fn(async (url: string) => {
      if (url.includes(OTHER)) return Response.json({ error: "gone" }, { status: 404 });
      return Response.json(url.includes("/verify/")
        ? { cardId: CARD, status: "valid", languageCode: "ta-IN", fullNameEn: "Kartik Rao", fullNameNative: "கார்த்திக் ராவ்", fields: {}, issuerName: "Meena", eventName: "Vaigai", issuedAt: null, audioUrl: null }
        : { event: { id: EVENT, name: "Vaigai", themeConfig: { fields: [] }, prompt: "for the organiser", organiserId: "o" } });
    }));
    const found = await phoneBadges(new AbortController().signal);
    expect(found).toMatchObject([{ cardId: CARD, status: "valid", event: { id: EVENT, issuerName: "Meena" } }]);
    expect(JSON.stringify(found)).not.toContain("for the organiser");
  });

  it("join the account's, each once, with the newest on this phone first", () => {
    const one = (cardId: string, status = "pending") => ({ cardId, status }) as MyBadge;
    me.write(ME);
    expect(together([one("a"), one(CARD, "valid")], [one(CARD), one("b")]).map(({ cardId, status }) => `${cardId} ${status}`)).toEqual([`${CARD} valid`, "b pending", "a pending"]);
  });
});

describe("news of an approval", () => {
  it("is told once, and only to someone who was waiting", () => {
    me.write(ME);
    me.update(CARD, "valid");
    me.update(CARD, "valid");
    expect(me.read()?.news).toBe(true);
    me.seen(CARD);
    me.update(CARD, "valid");
    expect(me.read()?.news).toBeUndefined();
    me.update(CARD, "revoked");
    me.update(CARD, "valid");
    expect(me.read()?.news).toBeUndefined();
  });

  it("is taken back when the badge is", () => {
    me.write(ME);
    me.update(CARD, "valid");
    me.update(CARD, "revoked");
    expect(me.read()).toMatchObject({ status: "revoked" });
    expect(me.read()?.news).toBeUndefined();
  });
});

describe("the language", () => {
  it("comes from what they picked, then their badge, then the phone, or is asked", () => {
    expect(knownLanguage()).toBeNull();
    vi.stubGlobal("navigator", { languages: ["en-IN", "or-IN", "hi"] });
    expect(knownLanguage()).toBe("od-IN");
    me.write(ME);
    expect(knownLanguage()).toBe("ta-IN");
    pickedLanguage.write("bn-IN");
    expect(knownLanguage()).toBe("bn-IN");
    forgetBadge(EVENT, CARD);
    expect(knownLanguage()).toBe("od-IN");
    localStorage.setItem("pramaan-language", "xx");
    expect(pickedLanguage.read()).toBeNull();
  });

  it("can be changed on the badge page unless the organiser fixed it", () => {
    const nothing = () => undefined;
    const props = { eventName: "Vaigai", language: "ta-IN" as const, details: [], onTap: nothing, onRecorded: nothing, onLetter: nothing };
    const open = renderToStaticMarkup(h(SpeakStep, { ...props, onLanguage: nothing }));
    expect(open).toContain("Vaigai");
    expect(open).toContain("speak in");
    expect(renderToStaticMarkup(h(SpeakStep, props))).not.toContain("speak in");
  });
});

describe("a post for before the event", () => {
  it.each(SUPPORTED_LANGUAGES.map(({ code }) => code))("is ready in %s", (code) => {
    const post = goingPost("Vaigai", code, "native");
    expect(isEntirelyInScript(post.headline.replace("Vaigai", ""), code)).toBe(true);
    expect(goingPost("Vaigai", code, "english").linkedin).toBe("I’m going to Vaigai. See you there!");
  });

  it("uses the caption Sarvam wrote for the badge, and fits a long event name", () => {
    expect(goingPost("Vaigai", "ta-IN", "native", { english: "Hi", native: "வணக்கம்" }).whatsapp).toBe("வணக்கம்");
    const long = goingPost("Very long event name ".repeat(15), "hi-IN", "english");
    expect([...long.headline].length).toBeLessThanOrEqual(TEXT_LIMIT.headline);
    expect([...long.x].length).toBeLessThanOrEqual(TEXT_LIMIT.x);
  });

  it("says which post is for before the event and which is for after it starts", () => {
    const nothing = () => undefined;
    const html = renderToStaticMarkup(h(WhenStep, { eventName: "Vaigai", askName: false, name: "", busy: false, problem: null, onName: nothing, onGoing: nothing, onBeen: nothing }));
    expect(html).toContain("Make a post about Vaigai");
    const order = ["Before the event", "I’m going", "Once it has started", "What I did there"].map((words) => html.indexOf(words));
    expect(order.every((at) => at >= 0)).toBe(true);
    expect(order).toEqual([...order].sort((a, b) => a - b));
  });
});

describe("POST /api/name-intake", () => {
  const s = vi.mocked(sarvam);
  beforeEach(() => {
    vi.clearAllMocks();
    resetRateLimits();
    process.env.AUTH_SECRET ??= "a-test-secret-that-is-long-enough-for-signing";
    vi.mocked(dbQuery).mockImplementation((async (sql: string) => ({
      rows: sql.includes("FROM events") ? [{ name: "Vaigai", hashtag: null, social_handles: null, theme_config: { fields: ["name", "college"] } }] : [],
    })) as never);
    s.translateText.mockImplementation(async ({ input }) => `ta:${input}`);
    s.transliterateName.mockResolvedValue("கார்த்திக் ராவ்");
    s.chatComplete.mockResolvedValue("I got my card!");
  });
  const send = (body: object, ip = "203.0.113.9") => {
    const text = JSON.stringify({ eventId: EVENT, languageCode: "ta-IN", fullNameEn: "Kartik Rao", fullNameNative: "கார்த்திக் ராவ்", ...body });
    return POST(new Request("http://localhost/api/name-intake", { method: "POST", body: text, headers: { "content-type": "application/json", "content-length": String(Buffer.byteLength(text)), "x-forwarded-for": ip } }));
  };

  it("gives a draft with the name as it was, asks for the rest, and tells the organiser", async () => {
    const reply = await send({});
    expect(reply.status).toBe(200);
    const body = (await reply.json()) as VoiceIntakeResponse;
    expect(body.cardDraft).toEqual({ languageCode: "ta-IN", fullNameEn: "Kartik Rao", fullNameNative: "கார்த்திக் ராவ்", fields: {} });
    expect(body.missingFields).toEqual(["college"]);
    expect(readDraft(body.draftToken)).toMatchObject({ eventId: EVENT, source: "voice", flagReasons: [FROM_POST] });
    expect(fromVoice(body).readBackToken).toBeTruthy();
    expect(s.transliterateName).not.toHaveBeenCalledWith(expect.objectContaining({ targetLanguageCode: "ta-IN" }));
    expect(s.transcribeSpeech).not.toHaveBeenCalled();
  });

  it("writes the name again when the two spellings are two people", async () => {
    s.transliterateName.mockImplementation(async ({ targetLanguageCode }) => (targetLanguageCode === "en-IN" ? "Meena Sundaram" : "கார்த்திக் ராவ்"));
    expect((await (await send({ fullNameNative: "மீனா சுந்தரம்" })).json()).cardDraft.fullNameNative).toBe("கார்த்திக் ராவ்");
  });

  it("writes the name again when the event uses another script", async () => {
    s.transliterateName.mockResolvedValue("ಕಾರ್ತಿಕ್ ರಾವ್");
    expect((await (await send({ languageCode: "kn-IN" })).json()).cardDraft.fullNameNative).toBe("ಕಾರ್ತಿಕ್ ರಾವ್");
  });

  it("refuses a name without English letters, bad input, an unknown event and too many tries", async () => {
    expect((await send({ fullNameEn: "கார்த்திக்" })).status).toBe(422);
    expect((await send({ languageCode: "fr-FR" })).status).toBe(400);
    expect((await send({ fullNameEn: "x".repeat(121) })).status).toBe(400);
    vi.mocked(dbQuery).mockResolvedValue({ rows: [] } as never);
    expect((await send({})).status).toBe(404);
    const many = await Promise.all(Array.from({ length: 21 }, () => send({}, "203.0.113.77")));
    expect(many.at(-1)!.status).toBe(429);
  });
});
