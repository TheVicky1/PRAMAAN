import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { MAX_BATCH, runBatch } from "@/lib/agnipariksha/runner";

export const dynamic = "force-dynamic";
export const maxDuration = 90;

const RunSchema = z.object({
  step: z.enum(["hear", "write", "say"]),
  limit: z.number().int().min(1).max(MAX_BATCH).default(6),
  after: z.string().uuid().nullish(),
});

/** Organiser signup is open, so a session is not enough to spend credits. */
function hasRunKey(request: Request): boolean {
  const expected = process.env.AGNIPARIKSHA_RUN_KEY?.trim();
  if (!expected) return false;
  const given = request.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1].trim() ?? "";
  const a = Buffer.from(given, "utf8");
  const b = Buffer.from(expected, "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(request: Request): Promise<NextResponse> {
  if (!hasRunKey(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const parsed = RunSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid run request", issues: parsed.error.flatten() },
      { status: 400 }
    );
  }
  const { step, limit, after } = parsed.data;
  try {
    return NextResponse.json(await runBatch(step, limit, after ?? null));
  } catch (error) {
    console.error("Agnipariksha run failed:", error instanceof Error ? error.message : "unknown");
    return NextResponse.json({ error: "Run failed" }, { status: 500 });
  }
}
