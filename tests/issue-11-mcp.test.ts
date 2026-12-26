import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as sessionModule from "@/lib/auth/session";
import * as poolModule from "@/lib/db/pool";
import { GET as getMcp, POST as postMcp } from "@/app/api/mcp/route";

const SAMPLE_ORG_UUID = "33333333-3333-4333-8333-333333333333";
const SAMPLE_EVENT_UUID = "11111111-1111-4111-8111-111111111111";
const SAMPLE_CARD_UUID = "22222222-2222-4222-8222-222222222222";

describe("Cowork MCP Server (/api/mcp)", () => {
  const originalMcpKey = process.env.MCP_API_KEY;

  beforeEach(() => {
    process.env.MCP_API_KEY = "test-mcp-secret-key";
  });

  afterEach(() => {
    if (originalMcpKey === undefined) {
      delete process.env.MCP_API_KEY;
    } else {
      process.env.MCP_API_KEY = originalMcpKey;
    }
    vi.restoreAllMocks();
  });

  it("exposes connector metadata on GET /api/mcp", async () => {
    const res = await getMcp();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.name).toBe("pramaan-cowork-mcp");
    expect(body.tools).toEqual([
      "list_pending_cards",
      "approve_card",
      "revoke_card",
      "get_event_stats",
    ]);
  });

  it("rejects unauthenticated POST /api/mcp with 401", async () => {
    vi.spyOn(sessionModule, "getAuthenticatedOrganiser").mockResolvedValue(null);

    const req = new Request("http://localhost:3000/api/mcp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
    });
    const res = await postMcp(req);
    expect(res.status).toBe(401);
    const body = await res.json();
    expect(body.error.code).toBe(-32001);
  });

  it("handles initialize and tools/list with valid Bearer MCP_API_KEY", async () => {
    vi.spyOn(sessionModule, "getAuthenticatedOrganiser").mockResolvedValue(null);

    const initReq = new Request("http://localhost:3000/api/mcp", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer test-mcp-secret-key",
      },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize" }),
    });
    const initRes = await postMcp(initReq);
    expect(initRes.status).toBe(200);
    const initBody = await initRes.json();
    expect(initBody.result.serverInfo.name).toBe("pramaan-cowork-mcp");

    const listReq = new Request("http://localhost:3000/api/mcp", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-mcp-key": "test-mcp-secret-key",
      },
      body: JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/list" }),
    });
    const listRes = await postMcp(listReq);
    expect(listRes.status).toBe(200);
    const listBody = await listRes.json();
    expect(listBody.result.tools).toHaveLength(4);
  });

  it("executes list_pending_cards and approve_card with organiser session", async () => {
    vi.spyOn(sessionModule, "getAuthenticatedOrganiser").mockResolvedValue({
      organiserId: SAMPLE_ORG_UUID,
      email: "vicky@example.com",
      name: "Vicky",
      exp: Math.floor(Date.now() / 1000) + 3600,
    });

    vi.spyOn(poolModule, "dbQuery")
      .mockResolvedValueOnce({
        rows: [
          {
            id: SAMPLE_CARD_UUID,
            event_id: SAMPLE_EVENT_UUID,
            status: "pending",
            language_code: "hi-IN",
            full_name_en: "Aarav Sharma",
            full_name_native: "आरव शर्मा",
            prism_confidence: 0.88,
            flag_reasons: [],
            created_at: "2026-12-26T10:00:00.000Z",
          },
        ],
        rowCount: 1,
        command: "SELECT",
        oid: 0,
        fields: [],
      })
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
            status: "valid",
            full_name_en: "Aarav Sharma",
            approved_at: "2026-12-26T12:00:00.000Z",
          },
        ],
        rowCount: 1,
        command: "UPDATE",
        oid: 0,
        fields: [],
      });

    const listCall = new Request("http://localhost:3000/api/mcp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 10,
        method: "tools/call",
        params: { name: "list_pending_cards", arguments: {} },
      }),
    });
    const listRes = await postMcp(listCall);
    const listData = JSON.parse((await listRes.json()).result.content[0].text);
    expect(listData.count).toBe(1);

    const approveCall = new Request("http://localhost:3000/api/mcp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 11,
        method: "tools/call",
        params: {
          name: "approve_card",
          arguments: { cardId: SAMPLE_CARD_UUID },
        },
      }),
    });
    const approveRes = await postMcp(approveCall);
    const approveData = JSON.parse((await approveRes.json()).result.content[0].text);
    expect(approveData.card.status).toBe("valid");
  });

  it("executes get_event_stats and rejects unknown MCP methods", async () => {
    vi.spyOn(sessionModule, "getAuthenticatedOrganiser").mockResolvedValue({
      organiserId: SAMPLE_ORG_UUID,
      email: "vicky@example.com",
      name: "Vicky",
      exp: Math.floor(Date.now() / 1000) + 3600,
    });

    vi.spyOn(poolModule, "dbQuery")
      .mockResolvedValueOnce({
        rows: [{ id: SAMPLE_EVENT_UUID, name: "PRAMAAN Fest" }],
        rowCount: 1,
        command: "SELECT",
        oid: 0,
        fields: [],
      })
      .mockResolvedValueOnce({
        rows: [
          { status: "valid", count: "12" },
          { status: "flagged", count: "2" },
        ],
        rowCount: 2,
        command: "SELECT",
        oid: 0,
        fields: [],
      });

    const statsReq = new Request("http://localhost:3000/api/mcp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 12,
        method: "tools/call",
        params: {
          name: "get_event_stats",
          arguments: { eventId: SAMPLE_EVENT_UUID },
        },
      }),
    });
    const statsRes = await postMcp(statsReq);
    const statsData = JSON.parse((await statsRes.json()).result.content[0].text);
    expect(statsData.counts.valid).toBe(12);
    expect(statsData.counts.flagged).toBe(2);
    expect(statsData.counts.pending).toBe(0);

    const badMethodReq = new Request("http://localhost:3000/api/mcp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 13, method: "unknown/method" }),
    });
    const badRes = await postMcp(badMethodReq);
    const badBody = await badRes.json();
    expect(badBody.error.code).toBe(-32601);

    const nullReq = new Request("http://localhost:3000/api/mcp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "null",
    });
    const nullRes = await postMcp(nullReq);
    expect(nullRes.status).toBe(400);
    const nullBody = await nullRes.json();
    expect(nullBody.error.code).toBe(-32600);
  });
});
