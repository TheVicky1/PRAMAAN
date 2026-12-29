import { afterEach, describe, expect, it, vi } from "vitest";
import * as poolModule from "@/lib/db/pool";
import { GET } from "@/app/api/health/route";

describe("GET /api/health", () => {
  const originalDatabaseUrl = process.env.DATABASE_URL;

  afterEach(() => {
    if (originalDatabaseUrl === undefined) {
      delete process.env.DATABASE_URL;
    } else {
      process.env.DATABASE_URL = originalDatabaseUrl;
    }
    vi.restoreAllMocks();
  });

  it("returns 200 degraded when DATABASE_URL is not configured", async () => {
    delete process.env.DATABASE_URL;
    const response = await GET();
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.service).toBe("pramaan");
    expect(body.status).toBe("degraded");
    expect(body.database).toBe("unconfigured");
    expect(typeof body.timestamp).toBe("string");
  });

  it("returns 200 ok when database is connected", async () => {
    vi.spyOn(poolModule, "checkDatabaseHealth").mockResolvedValue({
      status: "connected",
      latencyMs: 4,
    });
    const response = await GET();
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.status).toBe("ok");
    expect(body.database).toBe("connected");
    expect(body.latencyMs).toBe(4);
  });

  it("returns 503 unhealthy when database check errors", async () => {
    vi.spyOn(poolModule, "checkDatabaseHealth").mockResolvedValue({
      status: "error",
      latencyMs: 12,
      error: "connection refused",
    });
    const response = await GET();
    expect(response.status).toBe(503);
    const body = await response.json();
    expect(body.status).toBe("unhealthy");
    expect(body.database).toBe("error");
    // The reason stays on the server.
    expect(body.error).toBe("unavailable");
  });
});
