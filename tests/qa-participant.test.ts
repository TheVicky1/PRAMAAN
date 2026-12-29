import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const at = vi.hoisted(() => ({ path: "/", query: "" }));
const remembered = vi.hoisted(() => ({ me: null as unknown }));
vi.mock("next/navigation", () => ({
  usePathname: () => at.path,
  useSearchParams: () => new URLSearchParams(at.query),
  useRouter: () => ({ refresh: () => undefined, push: () => undefined }),
}));
// The server draws every page without a name. Here the phone already knows one.
vi.mock("@/components/app/me", async (original) => ({
  ...(await original<typeof import("@/components/app/me")>()),
  useMe: () => remembered.me,
}));

import { SiteHeader } from "@/components/app/SiteHeader";
import type { Me } from "@/components/app/me";
import { navLinks } from "@/components/app/platform-links";
import { VerifyResult } from "@/components/card/VerifyResult";
import { CheckStep } from "@/components/participate/CheckStep";
import { afterTyping, askAgainIn, fromDocument, fromVoice, isLive, letterNote } from "@/components/participate/flow";
import type { PublicEvent } from "@/lib/events/public-event";
import { prismFlagReason } from "@/lib/intake/doc-fields";
import type { CardStatus, DocIntakeResponse, PublicVerifyResponse } from "@/types/pramaan";

const EVENT = "11111111-1111-4111-8111-111111111111";
const CARD = "22222222-2222-4222-8222-222222222222";
const ME: Me = { cardId: CARD, status: "valid", languageCode: "ta-IN", fullNameEn: "Kartik Rao", fullNameNative: "கார்த்திக் ராவ்", eventId: EVENT, eventName: "Vaigai Hack Night" };

const header = (path: string, query = "") => {
  Object.assign(at, { path, query });
  return renderToStaticMarkup(h(SiteHeader));
};

beforeEach(() => {
  remembered.me = null;
});

describe("a badge that is open on the phone", () => {
  it("keeps asking after approval, because the organiser can still take it back", () => {
    expect(askAgainIn("pending")).toBe(10_000);
    expect(askAgainIn("flagged")).toBe(10_000);
    expect(askAgainIn("valid")).toBe(60_000);
  });

  it("stops asking once nothing can change", () => {
    expect(askAgainIn("revoked")).toBeNull();
    expect(askAgainIn("expired")).toBeNull();
  });

  it("can be saved only while it is waiting or approved", () => {
    expect((["pending", "flagged", "valid", "revoked", "expired"] as const).filter(isLive)).toEqual(["pending", "flagged", "valid"]);
  });
});

describe("a scan of a card that was never approved", () => {
  const scan = (status: CardStatus, issuedAt: string | null) => {
    const card: PublicVerifyResponse = {
      cardId: CARD, status, eventName: "Vaigai Hack Night", issuerName: "Meena", issuedAt, languageCode: "ta-IN",
      fullNameEn: "Kartik Rao", fullNameNative: "கார்த்திக் ராவ்", fields: { college: "IIT Madras" }, audioUrl: null,
    };
    return renderToStaticMarkup(h(VerifyResult, { card, checkedAt: new Date("2026-12-27T12:00:00Z") }));
  };

  it.each(["revoked", "expired"] as const)("keeps the name private when it was %s before approval", (status) => {
    const html = scan(status, null);
    expect(html).toContain("Not issued yet");
    for (const text of ["Kartik", "கார்த்திக்", "IIT Madras", "Revoked", "Expired"]) expect(html).not.toContain(text);
  });

  it("still says whose card it was when it was approved first", () => {
    const html = scan("revoked", "2026-12-27T11:30:00.000Z");
    expect(html).toContain(">Revoked<");
    expect(html).toContain("Kartik Rao");
  });
});

describe("the header for someone with a badge", () => {
  const post = `href="/app/participant/post/${CARD}"`;

  it("does not offer the post page while that page is open", () => {
    remembered.me = ME;
    expect(header("/yatra")).toContain(post);
    const html = header("/post", `badge=${CARD}`);
    expect(html).not.toContain(post);
    expect(html).toContain("Kartik Rao");
    // Someone else's badge, or no badge, is another page.
    expect(header("/post", "badge=33333333-3333-4333-8333-333333333333")).toContain(post);
    expect(header("/post")).toContain(post);
  });

  it("sends Get a badge to the event the phone already knows", () => {
    expect(navLinks()[0]).toMatchObject({ href: "/participate/demo", label: "Get a badge" });
    expect(navLinks(EVENT)[0]).toMatchObject({ href: `/participate/${EVENT}`, label: "Get a badge" });
    expect(navLinks(EVENT)[1].href).toBe("/post");
    expect(header("/yatra")).toContain('href="/participate/demo"');
    remembered.me = ME;
    const html = header(`/participate/${EVENT}`);
    expect(html).not.toContain('href="/participate/demo"');
    expect(html).toMatch(new RegExp(`<a(?=[^>]*aria-current="page")(?=[^>]*href="/participate/${EVENT}")[^>]*>Get a badge`));
  });
});

describe("a letter added to a spoken badge", () => {
  const event: PublicEvent = {
    id: EVENT, name: "Vaigai Hack Night", logoUrl: null, hashtag: null, socialHandles: null, issuerName: "Meena",
    themeConfig: { primaryColor: "#0b6f67", accentColor: "#ffc72c", badgeStyle: "arch", fields: ["name", "college"] },
  };
  const cardDraft = { languageCode: "ta-IN" as const, fullNameEn: "Karthik Rao", fullNameNative: "கார்த்திக் ராவ்", fields: {} };
  const reply = (prismConfidence: number | null, flagReasons: string[] = []): DocIntakeResponse => ({
    draftToken: "t2", cardDraft, readBackText: "", readBackAudioBase64: null, status: flagReasons.length ? "flagged" : "pending",
    extractedFields: {}, fullNameEn: cardDraft.fullNameEn, fullNameNative: cardDraft.fullNameNative, prismConfidence, flagReasons,
  });
  const nothing = () => {};
  const check = (draft: ReturnType<typeof fromDocument>) =>
    renderToStaticMarkup(h(CheckStep, { mode: "check", onMode: nothing, event, draft, playing: false, loadingSound: false, soundFailed: false, onHear: nothing, onTap: nothing, onChange: nothing, onConfirm: nothing, onCorrection: nothing, onType: nothing, onLetter: nothing, onRestart: nothing }));

  it("says the names match", () => {
    expect(letterNote(reply(0.93))).toBe("The name on your letter matches the name you said.");
    expect(check(fromDocument(reply(0.93), true))).toContain("matches the name you said");
  });

  // The reasons are made by the server's own function, so a change of its wording fails here.
  it.each([
    { isMatch: false, probability: 0.31, verdict: "mismatch" as const, letter: "Suresh Iyer" },
    { isMatch: true, probability: 0.9, verdict: "auto_match" as const, letter: "K" },
    { isMatch: true, probability: 0.9, verdict: "auto_match" as const, letter: "Suresh Iyer" },
  ])("says what the letter has when the names differ ($verdict, $letter)", ({ letter, ...prism }) => {
    const reason = prismFlagReason(prism, cardDraft.fullNameEn, letter);
    expect(reason).not.toBeNull();
    const note = letterNote(reply(prism.probability, ["Second model check could not run", reason!]));
    expect(note).toBe(`Your letter has the name “${letter}”. Your badge keeps the name you said, and the organiser will check.`);
    expect(check(fromDocument(reply(prism.probability, [reason!]), true))).toContain(letter);
  });

  it("only says the letter was added when the names could not be compared", () => {
    expect(letterNote(reply(null, ['No English-letter name found in the document to compare with spoken "Karthik Rao"']))).toBe("Your letter was added.");
  });

  it("says nothing for a badge made from a letter alone, or once the badge was changed", () => {
    expect(fromDocument(reply(0.93), false).letter).toBeNull();
    expect(fromVoice({ cardDraft, draftToken: "t1", transcript: "", missingFields: [], followUpQuestion: null, readBackText: "", readBackAudioBase64: null, socialCaptionEn: "", socialCaptionNative: "" }).letter).toBeNull();
    expect(afterTyping(fromDocument(reply(0.93), true), { fullNameEn: "Kartik Rao" }).letter).toBeNull();
  });
});
