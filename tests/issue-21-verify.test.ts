import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

const dbQuery = vi.hoisted(() => vi.fn());
vi.mock("@/lib/db/pool", () => ({ dbQuery }));

import VerifyPage from "@/app/verify/[cardId]/page";
import { soundProblem } from "@/components/card/HearName";
import { VerifyResult } from "@/components/card/VerifyResult";
import type { CardStatus, PublicVerifyResponse } from "@/types/pramaan";

const ID = "7c9e6679-7425-40de-944b-e07fc1f90ae7";
const card = (status: CardStatus): PublicVerifyResponse => ({
  cardId: ID, status, eventName: "Vaigai Hack Night", issuerName: "Meena", issuedAt: "2026-12-27T11:30:00.000Z", languageCode: "ta-IN",
  fullNameEn: "Kartik Rao", fullNameNative: "கார்த்திக் ராவ்", fields: { name: "Kartik Rao", college: "IIT Madras", role: "" },
  audioUrl: status === "valid" ? `/api/verify/${ID}/audio` : null,
});
const show = (status: CardStatus) => renderToStaticMarkup(h(VerifyResult, { card: card(status), checkedAt: new Date("2026-12-27T12:00:00Z") }));

afterEach(() => {
  vi.unstubAllGlobals();
  dbQuery.mockReset();
});

describe("what a scan shows", () => {
  it("shows a valid card in full, with its sound", () => {
    const html = show("valid");
    for (const text of [">Valid<", "Kartik Rao", "கார்த்திக் ராவ்", "IIT Madras", "Meena", "27 December 2026", "5:00", "Hear this name"]) expect(html).toContain(text);
    expect(html).toContain(`src="/api/verify/${ID}/audio"`);
    // Empty details and the name field are not repeated.
    expect(html).not.toContain(">Role<");
    expect(html).not.toContain(">Name<");
  });

  it.each([["revoked", "Revoked"], ["expired", "Expired"]] as const)("shows whose %s card it is, and nothing more", (status, label) => {
    const html = show(status);
    expect(html).toContain(`>${label}<`);
    expect(html).toContain("Kartik Rao");
    for (const text of ["IIT Madras", "<audio", ">Valid<", "Issued on"]) expect(html).not.toContain(text);
  });

  it.each(["pending", "flagged"] as const)("keeps an unchecked %s card private", (status) => {
    const html = show(status);
    expect(html).toContain("Not issued yet");
    for (const text of ["Kartik", "கார்த்திக்", "IIT Madras", "<audio", "flagged"]) expect(html).not.toContain(text);
  });
});

describe("the page", () => {
  const open = (cardId: string) => VerifyPage({ params: Promise.resolve({ cardId }) });

  it("is not found for a bad id, without asking the database, and for an unknown one", async () => {
    await expect(open("1 OR 1=1")).rejects.toThrow(/404|NOT_FOUND/);
    expect(dbQuery).not.toHaveBeenCalled();
    dbQuery.mockResolvedValue({ rows: [] });
    await expect(open(ID)).rejects.toThrow(/404|NOT_FOUND/);
  });
});

describe("when the name doesn't play", () => {
  it.each([[429, /Many people/], [409, /no longer valid/], [502, /connection/]])("explains %i", async (status, message) => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(null, { status })));
    expect(await soundProblem("/sound")).toMatch(message);
  });

  it("explains being offline", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => { throw new TypeError("offline"); }));
    expect(await soundProblem("/sound")).toMatch(/connection/);
  });
});
