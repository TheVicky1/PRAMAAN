import { Pool, type QueryResult, type QueryResultRow } from "pg";

declare global {
  var __pramaanDbPool: Pool | undefined;
}

function shouldUseSsl(connectionString: string): boolean {
  if (process.env.PGSSLMODE === "disable") {
    return false;
  }
  return (
    connectionString.includes("render.com") ||
    process.env.NODE_ENV === "production"
  );
}

export function getPool(): Pool {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL environment variable is not configured.");
  }

  if (!globalThis.__pramaanDbPool) {
    globalThis.__pramaanDbPool = new Pool({
      connectionString,
      max: 10,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 5_000,
      ssl: shouldUseSsl(connectionString)
        ? { rejectUnauthorized: false }
        : undefined,
    });
  }

  return globalThis.__pramaanDbPool;
}

export async function dbQuery<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params: unknown[] = []
): Promise<QueryResult<T>> {
  const pool = getPool();
  return pool.query<T>(text, params);
}

export interface DatabaseHealth {
  status: "connected" | "unconfigured" | "error";
  latencyMs?: number;
  error?: string;
}

export async function checkDatabaseHealth(): Promise<DatabaseHealth> {
  if (!process.env.DATABASE_URL) {
    return { status: "unconfigured" };
  }

  const startedAt = Date.now();
  try {
    await dbQuery("SELECT 1");
    return {
      status: "connected",
      latencyMs: Date.now() - startedAt,
    };
  } catch (err) {
    return {
      status: "error",
      latencyMs: Date.now() - startedAt,
      error: err instanceof Error ? err.message : "Unknown database error",
    };
  }
}
