import { NextResponse } from "next/server";
import { z } from "zod";
import { checkRateLimit, clientIp } from "@/lib/intake/guards";
import { visitStop } from "@/lib/yatra/engine";
import { cleanName } from "@/lib/yatra/names";
import { STOP_BY_ID } from "@/lib/yatra/stops";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const StopSchema = z.object({ name: z.string().max(200), stopId: z.string().max(20) });

/** People at one event often share an address, so this allows ten journeys. */
const PER_VISITOR = { limit: 60, windowMs: 10 * 60_000 };
/** The page is public and every stop spends credits. */
const EVERYONE = { limit: 3000, windowMs: 24 * 60 * 60_000 };

/** One stop of a Naam Yatra. Nothing is saved to the database. */
export async function POST(request: Request): Promise<NextResponse> {
  const parsed = StopSchema.safeParse(await request.json().catch(() => null));
  const name = parsed.success ? cleanName(parsed.data.name) : null;
  const stop = parsed.success ? STOP_BY_ID.get(parsed.data.stopId) : undefined;
  if (!name || !stop) {
    return NextResponse.json({ error: "Send a name in English letters and a stop." }, { status: 400 });
  }

  const visitor = checkRateLimit(`yatra:${clientIp(request)}`, PER_VISITOR.limit, PER_VISITOR.windowMs);
  const limited = visitor.ok ? checkRateLimit("yatra-all", EVERYONE.limit, EVERYONE.windowMs) : visitor;
  if (!limited.ok) {
    return NextResponse.json(
      { error: "Too many journeys right now. Please try again later." },
      { status: 429, headers: { "Retry-After": String(limited.retryAfterSeconds) } }
    );
  }

  try {
    return NextResponse.json(await visitStop(name, stop));
  } catch (error) {
    console.error("Yatra stop failed at", stop.id, error instanceof Error ? error.name : "unknown");
    return NextResponse.json({ error: "This stop did not answer." }, { status: 502 });
  }
}
