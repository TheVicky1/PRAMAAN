import { NextResponse } from "next/server";
import { z } from "zod";
import { TOPICS } from "@/lib/captions/platforms";
import { cleanLine, writePostCaptions } from "@/lib/captions/write";
import { loadPublicEvent } from "@/lib/events/public-event";
import { checkRateLimit, clientIp } from "@/lib/intake/guards";
import { SUPPORTED_LANGUAGES, type LanguageCode } from "@/types/pramaan";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

const LANGUAGES = SUPPORTED_LANGUAGES.map(({ code }) => code) as [LanguageCode, ...LanguageCode[]];
const RequestSchema = z.object({
  eventId: z.string().uuid(),
  languageCode: z.enum(LANGUAGES),
  topic: z.enum(TOPICS),
  line: z.string().trim().max(200).optional(),
});

/** People at one event often share an address. */
const PER_VISITOR = { limit: 40, windowMs: 10 * 60_000 };
/**
 * Sarvam allows 60 chat requests a minute for the whole project. One press uses
 * two, or four when some captions need a second try, and making a badge needs them more.
 */
const PER_MINUTE = { limit: 12, windowMs: 60_000 };
/** The route is public and every request spends credits. */
const EVERYONE = { limit: 1500, windowMs: 24 * 60 * 60_000 };

/** Captions for one event, in English and the person's language. Nothing is saved. */
export async function POST(request: Request): Promise<NextResponse> {
  const parsed = RequestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Send an event, a language, a topic and a line of up to 200 characters." }, { status: 400 });
  }
  const visitor = checkRateLimit(`captions:${clientIp(request)}`, PER_VISITOR.limit, PER_VISITOR.windowMs);
  if (!visitor.ok) {
    return NextResponse.json(
      { error: "Too many captions. Please try again in a few minutes." },
      { status: 429, headers: { "Retry-After": String(visitor.retryAfterSeconds) } }
    );
  }

  const { eventId, languageCode, topic, line } = parsed.data;
  let event;
  try {
    event = await loadPublicEvent(eventId);
  } catch (error) {
    console.error("Post captions could not load the event:", error instanceof Error ? error.name : "unknown");
    return NextResponse.json({ error: "Could not load the event. Please try again." }, { status: 503 });
  }
  if (!event) return NextResponse.json({ error: "Event not found" }, { status: 404 });

  // When everyone together has used the allowance, people still get ready-made captions.
  // The minute comes first, so a busy minute does not use up the day.
  const allowed =
    checkRateLimit("captions-minute", PER_MINUTE.limit, PER_MINUTE.windowMs).ok &&
    checkRateLimit("captions-all", EVERYONE.limit, EVERYONE.windowMs).ok;
  return NextResponse.json(await writePostCaptions({ event, languageCode, topic, line: cleanLine(line) }, allowed), {
    headers: { "Cache-Control": "no-store" },
  });
}
