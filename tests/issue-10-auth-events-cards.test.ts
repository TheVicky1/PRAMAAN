import { afterEach, describe, expect, it, vi } from "vitest";
import * as sessionModule from "@/lib/auth/session";
import * as poolModule from "@/lib/db/pool";
import {
  GovIdBlockedError,
  assertNotGovIdLookalike,
  isValidUuid,
} from "@/lib/safety/gov-id-guard";
import { GET as getEvents, POST as createEvent } from "@/app/api/events/route";
import { GET as getCards } from "@/app/api/cards/route";
import { PATCH as patchCard } from "@/app/api/cards/[cardId]/route";
import { GET as verifyCard } from "@/app/api/verify/[cardId]/route";

const SAMPLE_EVENT_UUID = "11111111-1111-4111-8111-111111111111";
const SAMPLE_CARD_UUID = "22222222-2222-4222-8222-222222222222";
const SAMPLE_ORG_UUID = "33333333-3333-4333-8333-333333333333";

describe("Safety guardrails (gov-id-guard)", () => {
  it("blocks government ID lookalike terms including punctuation variants", () => {
    const blockedPrompts = [
      "Create an Aadhaar card clone",
      "Make a.a.d.h.a.a.r badge",
      "Official PAN Card layout",
      "Indian Passport replica",
      "Voter ID badge for students",
      "Driving Licence card",
      "Govt ID template",
    ];
    for (const prompt of blockedPrompts) {
      expect(() => assertNotGovIdLookalike(prompt)).toThrow(GovIdBlockedError);
    }
  });

  it("allows legitimate college and hackathon event prompts", () => {
    expect(() =>
      assertNotGovIdLookalike(
        "Sarvam Hackathon 2026",
        "Blue badge for mentors with name, college, and role"
      )
    ).not.toThrow();
  });

  it("validates UUIDs strictly", () => {
    expect(isValidUuid(SAMPLE_CARD_UUID)).toBe(true);
    expect(isValidUuid("not-a-uuid")).toBe(false);
  });
});

describe("Organiser password & HMAC session auth", () => {
  it("hashes and verifies passwords with timing-safe comparison", () => {
    const hash = sessionModule.hashPassword("super-secret-123");
    expect(sessionModule.verifyPassword("super-secret-123", hash)).toBe(true);
    expect(sessionModule.verifyPassword("wrong-password", hash)).toBe(false);
  });

  it("signs, verifies, and rejects tampered or expired tokens", () => {
    const token = sessionModule.signSessionToken({
      organiserId: SAMPLE_ORG_UUID,
      email: "vicky@example.com",
      name: "Vicky",
    });
    const verified = sessionModule.verifySessionToken(token);
    expect(verified?.organiserId).toBe(SAMPLE_ORG_UUID);

    const tampered = `${token.slice(0, -3)}xxx`;
    expect(sessionModule.verifySessionToken(tampered)).toBeNull();

    const expired = sessionModule.signSessionToken(
      { organiserId: SAMPLE_ORG_UUID, email: "v@x.com", name: "V" },
      -10
    );
    expect(sessionModule.verifySessionToken(expired)).toBeNull();
  });
});

describe("Protected Organiser APIs & Public Verification", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("returns 401 on /api/events and /api/cards when unauthenticated", async () => {
    vi.spyOn(sessionModule, "getAuthenticatedOrganiser").mockResolvedValue(null);

    const eventsRes = await getEvents();
    expect(eventsRes.status).toBe(401);

    const cardsRes = await getCards(new Request("http://localhost:3000/api/cards"));
    expect(cardsRes.status).toBe(401);
  });

  it("blocks gov-ID event creation with 400 GOV_ID_BLOCKED", async () => {
    vi.spyOn(sessionModule, "getAuthenticatedOrganiser").mockResolvedValue({
      organiserId: SAMPLE_ORG_UUID,
      email: "vicky@example.com",
      name: "Vicky",
      exp: Math.floor(Date.now() / 1000) + 3600,
    });

    const req = new Request("http://localhost:3000/api/events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Campus Event",
        prompt: "Create an Aadhaar ID card for attendees",
      }),
    });

    const res = await createEvent(req);
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.code).toBe("GOV_ID_BLOCKED");
  });

  it("creates an event with 201 and returns themeConfig", async () => {
    vi.spyOn(sessionModule, "getAuthenticatedOrganiser").mockResolvedValue({
      organiserId: SAMPLE_ORG_UUID,
      email: "vicky@example.com",
      name: "Vicky",
      exp: Math.floor(Date.now() / 1000) + 3600,
    });

    vi.spyOn(poolModule, "dbQuery").mockResolvedValue({
      rows: [
        {
          id: SAMPLE_EVENT_UUID,
          organiser_id: SAMPLE_ORG_UUID,
          name: "PRAMAAN Fest",
          prompt: "Blue badge for mentors with name and college",
          theme_config: {
            primaryColor: "#1d4ed8",
            accentColor: "#f59e0b",
            badgeStyle: "modern",
            fields: ["name", "college", "role"],
          },
          logo_url: null,
          hashtag: "#PRAMAAN",
          social_handles: "@SarvamAI",
          created_at: "2026-12-26T00:00:00.000Z",
        },
      ],
      rowCount: 1,
      command: "INSERT",
      oid: 0,
      fields: [],
    });

    const req = new Request("http://localhost:3000/api/events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "PRAMAAN Fest",
        prompt: "Blue badge for mentors with name and college",
        hashtag: "#PRAMAAN",
        socialHandles: "@SarvamAI",
      }),
    });

    const res = await createEvent(req);
    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.event.id).toBe(SAMPLE_EVENT_UUID);
    expect(body.event.themeConfig.badgeStyle).toBe("modern");
  });

  it("approves a card owned by the organiser via PATCH /api/cards/[cardId]", async () => {
    vi.spyOn(sessionModule, "getAuthenticatedOrganiser").mockResolvedValue({
      organiserId: SAMPLE_ORG_UUID,
      email: "vicky@example.com",
      name: "Vicky",
      exp: Math.floor(Date.now() / 1000) + 3600,
    });

    vi.spyOn(poolModule, "dbQuery")
      .mockResolvedValueOnce({
        rows: [{ id: SAMPLE_CARD_UUID }],
        rowCount: 1,
        command: "SELECT",
        oid: 0,
        fields: [],
      })
      .mockResolvedValueOnce({
        rows: [
          {
            id: SAMPLE_CARD_UUID,
            event_id: SAMPLE_EVENT_UUID,
            status: "valid",
            language_code: "hi-IN",
            full_name_en: "Aarav Sharma",
            full_name_native: "आरव शर्मा",
            fields: { role: "Mentor" },
            voice_clip_url: null,
            cloned_voice_id: null,
            prism_confidence: 0.91,
            flag_reasons: [],
            approved_by: SAMPLE_ORG_UUID,
            approved_at: "2026-12-26T12:00:00.000Z",
            created_at: "2026-12-26T11:00:00.000Z",
          },
        ],
        rowCount: 1,
        command: "UPDATE",
        oid: 0,
        fields: [],
      });

    const req = new Request(`http://localhost:3000/api/cards/${SAMPLE_CARD_UUID}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "approve" }),
    });

    const res = await patchCard(req, {
      params: Promise.resolve({ cardId: SAMPLE_CARD_UUID }),
    });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.card.status).toBe("valid");
    expect(body.card.approvedBy).toBe(SAMPLE_ORG_UUID);
  });

  it("returns PublicVerifyResponse without leaking private fields", async () => {
    const badRes = await verifyCard(new Request("http://localhost:3000/api/verify/bad"), {
      params: Promise.resolve({ cardId: "bad" }),
    });
    expect(badRes.status).toBe(400);

    vi.spyOn(poolModule, "dbQuery").mockResolvedValue({
      rows: [
        {
          card_id: SAMPLE_CARD_UUID,
          status: "valid",
          event_name: "PRAMAAN Fest",
          issuer_name: "Vicky Patel",
          issued_at: "2026-12-26T12:00:00.000Z",
          language_code: "hi-IN",
          full_name_en: "Aarav Sharma",
          full_name_native: "आरव शर्मा",
          fields: { role: "Mentor" },
          voice_clip_url: null,
        },
      ],
      rowCount: 1,
      command: "SELECT",
      oid: 0,
      fields: [],
    });

    const okRes = await verifyCard(
      new Request(`http://localhost:3000/api/verify/${SAMPLE_CARD_UUID}`),
      { params: Promise.resolve({ cardId: SAMPLE_CARD_UUID }) }
    );
    expect(okRes.status).toBe(200);
    const body = await okRes.json();
    expect(body.status).toBe("valid");
    expect(body.issuerName).toBe("Vicky Patel");
    expect(body).not.toHaveProperty("email");
    expect(body).not.toHaveProperty("password_hash");
    expect(body).not.toHaveProperty("prismConfidence");
  });

  it("returns 400 on invalid card status filter and malformed JSON bodies", async () => {
    vi.spyOn(sessionModule, "getAuthenticatedOrganiser").mockResolvedValue({
      organiserId: SAMPLE_ORG_UUID,
      email: "vicky@example.com",
      name: "Vicky",
      exp: Math.floor(Date.now() / 1000) + 3600,
    });

    const badStatusRes = await getCards(
      new Request("http://localhost:3000/api/cards?status=bogus")
    );
    expect(badStatusRes.status).toBe(400);

    const badJsonRes = await createEvent(
      new Request("http://localhost:3000/api/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{bad-json",
      })
    );
    expect(badJsonRes.status).toBe(400);
  });
});
