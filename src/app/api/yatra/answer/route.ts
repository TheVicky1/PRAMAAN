import { NextResponse } from "next/server";
import { checkRateLimit, clientIp } from "@/lib/intake/guards";
import { AnswerSchema, saveAnswer } from "@/lib/yatra/answers";

export const dynamic = "force-dynamic";

/** The same ten journeys the stop route allows one visitor. */
const PER_VISITOR = { limit: 10, windowMs: 10 * 60_000 };

/** Adds one owner's answer to the count. No name is accepted or stored. */
export async function POST(request: Request): Promise<NextResponse> {
  const limit = checkRateLimit(`yatra-answer:${clientIp(request)}`, PER_VISITOR.limit, PER_VISITOR.windowMs);
  if (!limit.ok) {
    return NextResponse.json(
      { error: "Too many answers. Please try again later." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } }
    );
  }
  const parsed = AnswerSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid answer" }, { status: 400 });
  }
  try {
    await saveAnswer(parsed.data);
    return NextResponse.json({ saved: true }, { status: 201 });
  } catch (error) {
    console.error("Yatra answer not saved:", error instanceof Error ? error.message : "unknown");
    return NextResponse.json({ error: "Your answer was not saved." }, { status: 503 });
  }
}
