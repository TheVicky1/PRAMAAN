import { NextResponse } from "next/server";
import { checkDatabaseHealth } from "@/lib/db/pool";

export const dynamic = "force-dynamic";

export async function GET(): Promise<NextResponse> {
  const db = await checkDatabaseHealth();
  const isError = db.status === "error";

  return NextResponse.json(
    {
      service: "pramaan",
      status: isError ? "unhealthy" : db.status === "connected" ? "ok" : "degraded",
      database: db.status,
      ...(db.latencyMs !== undefined ? { latencyMs: db.latencyMs } : {}),
      // The reason can name the database host or user, so it stays on the server.
      ...(db.error ? { error: "unavailable" } : {}),
      timestamp: new Date().toISOString(),
    },
    { status: isError ? 503 : 200 }
  );
}
