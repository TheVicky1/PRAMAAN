import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db/pool", () => ({ dbQuery: vi.fn() }));

import { detailsInOrder, whyNotAdded } from "@/components/organiser/badge-designs";
import { CardRow } from "@/components/organiser/ReviewQueue";
import { dbQuery } from "@/lib/db/pool";
import { loadVerifyCard } from "@/lib/events/verify-card";
import { GovIdBlockedError, assertNotGovIdLookalike } from "@/lib/safety/gov-id-guard";
import type { CardRecord } from "@/types/pramaan";

const CARD = "3f6f0a3e-6a51-4d0e-9d55-0f3e3f1c7a10";
const card = (more: Partial<CardRecord> = {}) => ({
  id: CARD, eventId: "e", status: "pending", languageCode: "mr-IN", fullNameEn: "Jyotsna Deshmukh", fullNameNative: "ज्योत्स्ना देशमुख",
  // The database gives the keys back in its own order.
  fields: { role: "Volunteer", college: "Sangam Institute", name: "Jyotsna Deshmukh", city: "" }, flagReasons: [], prismConfidence: null,
  ...more,
}) as unknown as CardRecord;
const row = (given: CardRecord, order: string[] = []) => renderToStaticMarkup(h(CardRow, { card: given, queue: "pending", busy: false, order, onAct: () => {} }));

describe("the government ID guard", () => {
  it.each(["PAN number", "pan no", "PAN-ID", "Voter number", "DL number", "Licence no", "pan_number"])("refuses a detail called %s", (detail) => {
    expect(() => assertNotGovIdLookalike("Tech Fest", detail)).toThrow(GovIdBlockedError);
  });

  it.each(["Company", "Panel number", "Japan number", "Span id", "Roll number", "Team", "Seat no", "Model number"])("allows %s", (detail) => {
    expect(() => assertNotGovIdLookalike("Tech Fest", detail)).not.toThrow();
  });
});

describe("a card's details", () => {
  it("come in the order of the badge, without the name and without empty ones", () => {
    expect(detailsInOrder(card().fields, ["name", "College", "role"])).toEqual([["college", "Sangam Institute"], ["role", "Volunteer"]]);
    expect(detailsInOrder({ zone: "B", role: "Guest" }, ["role"])).toEqual([["role", "Guest"], ["zone", "B"]]);
  });

  it("show in the queue in that order, with readable labels", () => {
    const html = row(card(), ["name", "college", "role"]);
    expect(html).toContain("Marathi, College: Sangam Institute, Role: Volunteer");
    expect(html).not.toContain("name:");
  });

  it("show the name once when it was typed in English only", () => {
    const html = row(card({ fullNameNative: "Jyotsna Deshmukh" }));
    expect(html.split("Jyotsna Deshmukh").length - 1).toBe(html.split('aria-label="').length - 1 + 1);
    expect(row(card())).toContain("ज्योत्स्ना देशमुख");
  });

  it("come in the order of the badge on the page a scan opens", async () => {
    vi.mocked(dbQuery).mockResolvedValue({ rows: [{ card_id: CARD, status: "valid", event_name: "E", issuer_name: "O", issued_at: null, language_code: "mr-IN", full_name_en: "A", full_name_native: "अ", fields: { role: "Volunteer", college: "Sangam" }, field_order: ["name", "college", "role"], voice_clip_url: null }] } as never);
    expect(Object.keys((await loadVerifyCard(CARD))!.fields)).toEqual(["college", "role"]);
    vi.mocked(dbQuery).mockResolvedValue({ rows: [{ card_id: CARD, status: "valid", event_name: "E", issuer_name: "O", issued_at: null, language_code: "mr-IN", full_name_en: "A", full_name_native: "अ", fields: { role: "Volunteer" }, field_order: null, voice_clip_url: null }] } as never);
    expect((await loadVerifyCard(CARD))!.fields).toEqual({ role: "Volunteer" });
  });
});

describe("adding your own detail", () => {
  it("says why nothing was added", () => {
    expect(whyNotAdded(["college"], " Name ")).toMatch(/always shown/);
    expect(whyNotAdded(["college"], "COLLEGE")).toBe("College is already chosen.");
    expect(whyNotAdded(["college"], "Batch")).toBeNull();
  });
});
