import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ usePathname: () => "/agnipariksha/judge", useRouter: () => ({ replace: vi.fn(), refresh: vi.fn() }) }));

import { JudgeFlow } from "@/components/agnipariksha/JudgeFlow";
import { BadLink } from "@/components/agnipariksha/PageFrame";
import { SubmitFlow } from "@/components/agnipariksha/submit/SubmitFlow";
import { VerifyResult } from "@/components/card/VerifyResult";
import { MyBadges } from "@/components/participant/MyBadges";
import type { MyBadge } from "@/components/participant/participant-api";
import type { JudgeItem } from "@/lib/agnipariksha/judge";
import type { CardStatus, PublicVerifyResponse } from "@/types/pramaan";

const badge = (cardId: string, status: CardStatus): MyBadge => ({
  cardId, status, languageCode: "hi-IN", fullNameEn: "Kavya Sharma", fullNameNative: "काव्या शर्मा", fields: {},
  event: { id: `e-${cardId}`, name: `Event ${cardId}`, logoUrl: null, hashtag: null, socialHandles: null, issuerName: "Meena", themeConfig: { primaryColor: "#0b6f67", accentColor: "#ffc72c", badgeStyle: "arch", fields: ["name"] } },
});
const mine = (...badges: MyBadge[]) => renderToStaticMarkup(h(MyBadges, { name: null, badges, origin: "https://pramaan.example", leaving: false, onLeave: () => {}, savable: [], onSave: () => {}, onSignIn: () => {} }));

describe("my badges", () => {
  it("keeps the next step of the newest badge at the bottom of a phone, and beside the badge on a laptop", () => {
    const buttons = [...mine(badge("1", "valid")).matchAll(/<a class="([^"]*)" href="[^"]*">Make your post</g)].map(([, look]) => look);
    expect(buttons).toHaveLength(2);
    expect(buttons.filter((look) => look.includes("max-md:hidden"))).toHaveLength(1);
  });

  it("offers no post for a badge that is not valid", () => {
    expect(mine(badge("1", "revoked"))).not.toContain("Make your post");
  });

  it("lists every other badge, closed", () => {
    const page = mine(badge("1", "valid"), badge("2", "pending"), badge("3", "expired"));
    expect(page.match(/aria-expanded="false"/g)).toHaveLength(2);
  });
});

describe("the check page", () => {
  const card: PublicVerifyResponse = { cardId: "1", status: "valid", languageCode: "hi-IN", fullNameEn: "Kavya Sharma", fullNameNative: "काव्या शर्मा", fields: {}, eventName: "Sangam", issuerName: "Meena", issuedAt: null, audioUrl: null };

  it("reads out the answer first, then the name, then the rest", () => {
    const page = renderToStaticMarkup(h(VerifyResult, { card, checkedAt: new Date(0), next: "NEXT", help: "HELP" }));
    const order = ["Valid", "काव्या शर्मा", "NEXT", "Issued by", "HELP"].map((words) => page.indexOf(words));
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(order[0]).toBeGreaterThan(-1);
  });
});

describe("Agnipariksha", () => {
  const item = (id: string, ownerPassed: boolean | null): JudgeItem => ({ resultId: id, itemType: id === "1" ? "own_name" : "surname", expectedEn: "Kavya", expectedNative: "काव्या", ownerPassed, acceptedRespelling: null });
  const judge = (...items: JudgeItem[]) => renderToStaticMarkup(h(JudgeFlow, { token: "t", lang: "hi", items, waiting: 0, letterTest: null }));

  it("has a way back while judging, but not from the first name", () => {
    expect(judge(item("1", true), item("2", null))).toContain('Back to </span>Your name');
    expect(judge(item("1", null), item("2", null))).not.toContain("Back to ");
  });

  it("shows no menu on a private link, even one that is broken", () => {
    const page = renderToStaticMarkup(h(BadLink));
    expect(page).toContain("This link does not work");
    for (const words of ["My badges", "Organisers", "<nav"]) expect(page).not.toContain(words);
  });

  it("leads back to the scores before the first name", () => {
    expect(renderToStaticMarkup(h(SubmitFlow))).toContain('Back to </span>Agnipariksha');
  });
});
