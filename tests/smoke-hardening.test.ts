import { afterEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import * as sessionModule from "@/lib/auth/session";
import * as verifyCardModule from "@/lib/events/verify-card";
import * as publicEventModule from "@/lib/events/public-event";
import { GET as getVerify } from "@/app/api/verify/[cardId]/route";
import { POST as postMcp } from "@/app/api/mcp/route";
import VerifyPage from "@/app/verify/[cardId]/page";
import PublicEventPage from "@/app/event/[eventId]/page";
import ParticipatePage from "@/app/participate/[eventId]/page";

const VALID_UUID = "00000000-0000-4000-8000-000000000000";

describe("Smoke test hardening fixes (TEST_001)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("GET /api/verify/[cardId] returns 503 JSON when database is unreachable", async () => {
    vi.spyOn(verifyCardModule, "loadVerifyCard").mockRejectedValue(
      new Error("DATABASE_URL is not configured")
    );

    const res = await getVerify(new Request(`http://localhost/api/verify/${VALID_UUID}`), {
      params: Promise.resolve({ cardId: VALID_UUID }),
    });

    expect(res.status).toBe(503);
    const body = await res.json();
    expect(body).toEqual({
      error: "Verification service is temporarily unavailable.",
      code: "DB_UNAVAILABLE",
    });
  });

  it("POST /api/mcp checks auth before validating JSON-RPC payload", async () => {
    vi.spyOn(sessionModule, "getAuthenticatedOrganiser").mockResolvedValue(null);

    const req = new Request("http://localhost/api/mcp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    const res = await postMcp(req);

    expect(res.status).toBe(401);
    const body = await res.json();
    expect(body.error.code).toBe(-32001);
    expect(body.error.message).toBe("Unauthorized MCP client");
  });

  it("dynamic DB-backed pages render graceful ServiceUnavailable instead of throwing 500", async () => {
    vi.spyOn(verifyCardModule, "loadVerifyCard").mockRejectedValue(new Error("DB down"));
    vi.spyOn(publicEventModule, "loadPublicEvent").mockRejectedValue(new Error("DB down"));

    const verifyHtml = renderToStaticMarkup(
      await VerifyPage({ params: Promise.resolve({ cardId: VALID_UUID }) })
    );
    expect(verifyHtml).toContain("This badge can’t be checked right now");

    const eventHtml = renderToStaticMarkup(
      await PublicEventPage({ params: Promise.resolve({ eventId: VALID_UUID }) })
    );
    expect(eventHtml).toContain("This event page can’t be loaded right now");

    const participateHtml = renderToStaticMarkup(
      await ParticipatePage({ params: Promise.resolve({ eventId: VALID_UUID }) })
    );
    expect(participateHtml).toContain("This event can’t be opened right now");
  });
});
