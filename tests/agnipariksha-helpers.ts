import { vi } from "vitest";
import * as poolModule from "@/lib/db/pool";

export type FetchFn = (url: string, init: RequestInit) => Promise<Response>;

export const VOLUNTEER = "44444444-4444-4444-8444-444444444444";
export const ITEM = "55555555-5555-4555-8555-555555555555";
export const ITEM_2 = "66666666-6666-4666-8666-666666666666";

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status });
}

/** First query returns `rows`; inserts are collected and succeed. */
export function mockDb(rows: unknown[]) {
  const inserts: unknown[][] = [];
  const selects: Array<{ sql: string; params: unknown[] }> = [];
  vi.spyOn(poolModule, "dbQuery").mockImplementation((async (sql: string, params: unknown[] = []) => {
    if (sql.includes("INSERT INTO")) {
      inserts.push(params);
      return { rows: [], rowCount: 1 };
    }
    selects.push({ sql, params });
    return { rows, rowCount: rows.length };
  }) as unknown as typeof poolModule.dbQuery);
  return { inserts, selects };
}
