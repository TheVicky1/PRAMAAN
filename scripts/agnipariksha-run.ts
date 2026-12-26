/**
 * Runs the Hear, Write and Say steps over every pending item.
 * Run: npm run agnipariksha:run            (all three steps)
 *      npm run agnipariksha:run -- say     (one step)
 *
 * Needs AGNIPARIKSHA_RUN_KEY, and NEXT_PUBLIC_APP_URL for the server to call.
 * Safe to stop and start again: finished items are skipped.
 */
import { existsSync } from "node:fs";

if (existsSync(".env.local") && typeof process.loadEnvFile === "function") {
  process.loadEnvFile(".env.local");
}

const BASE_URL = (process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
const KEY = process.env.AGNIPARIKSHA_RUN_KEY?.trim();
const BATCH = 6;
/** Sarvam allows 60 transliterate calls a minute and Write uses 2 per item. */
const GAP_MS: Record<string, number> = { hear: 3_000, write: 15_000, say: 5_000 };

interface BatchResult {
  recorded: number;
  autoPassed: number;
  failed: Array<{ itemId: string; error: string }>;
  nextCursor: string | null;
}

async function runStep(step: string): Promise<number> {
  let after: string | null = null;
  let recorded = 0;
  let passed = 0;
  let failed = 0;
  do {
    const startedAt = Date.now();
    const res = await fetch(`${BASE_URL}/api/agnipariksha/run`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${KEY}` },
      body: JSON.stringify({ step, limit: BATCH, after }),
    });
    if (!res.ok) throw new Error(`${step}: HTTP ${res.status} ${(await res.text()).slice(0, 200)}`);
    const batch = (await res.json()) as BatchResult;
    recorded += batch.recorded;
    passed += batch.autoPassed;
    failed += batch.failed.length;
    for (const f of batch.failed) console.log(`  ${step} ${f.itemId}: ${f.error}`);
    // Every call failing means a bad key, no credits or an outage. Stop spending time.
    if (batch.recorded === 0 && batch.failed.length === BATCH) {
      throw new Error(`${step}: a whole batch failed, stopping.`);
    }
    after = batch.nextCursor;
    if (after) {
      const wait = GAP_MS[step] - (Date.now() - startedAt);
      if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
    }
  } while (after);
  console.log(`${step}: ${recorded} recorded, ${passed} passed the automatic check, ${failed} to retry`);
  return failed;
}

async function main(): Promise<void> {
  if (!KEY) throw new Error("AGNIPARIKSHA_RUN_KEY is not set.");
  const wanted = process.argv.slice(2);
  const steps = wanted.length > 0 ? wanted : Object.keys(GAP_MS);
  const unknown = steps.filter((step) => !(step in GAP_MS));
  if (unknown.length > 0) throw new Error(`Unknown step: ${unknown.join(", ")}`);
  let failed = 0;
  for (const step of steps) failed += await runStep(step);
  if (failed > 0) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
