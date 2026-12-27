import { NextResponse } from "next/server";
import { dbQuery } from "@/lib/db/pool";
import { checkRateLimit, clientIp } from "@/lib/intake/guards";
import { apiError, voiceErrorResponse } from "@/lib/intake/voice-http";
import { isValidUuid } from "@/lib/safety/gov-id-guard";
import { NameAudioLimitError, nameAudio } from "@/lib/voice/name-audio";
import type { CardStatus, LanguageCode } from "@/types/pramaan";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ROUTE = "verify-audio";
/** High, because a campus can share one address. New sounds have their own lower limit. */
const LIMIT_PER_MINUTE = 600;

interface NameRow {
  status: CardStatus;
  language_code: LanguageCode;
  full_name_en: string;
  full_name_native: string;
}

/** The first and last byte asked for, null for the whole file, or "bad". */
function byteRange(header: string | null, size: number): [number, number] | null | "bad" {
  const match = header?.match(/^bytes=(\d*)-(\d*)$/);
  if (!match || (!match[1] && !match[2])) return null;
  const start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]));
  const end = match[1] && match[2] ? Math.min(Number(match[2]), size - 1) : size - 1;
  return start > end ? "bad" : [start, end];
}

/** "Hear this name" on the verify page. Takes a card id only, never free text. */
export async function GET(
  request: Request,
  context: { params: Promise<{ cardId: string }> }
): Promise<Response> {
  const { cardId } = await context.params;
  if (!isValidUuid(cardId)) return apiError(400, "Invalid verification ID", "BAD_CARD_ID");

  const busy = (retryAfterSeconds: number): NextResponse =>
    apiError(429, "Too many requests. Please wait and try again.", "RATE_LIMITED", {
      "Retry-After": String(retryAfterSeconds),
    });
  const address = clientIp(request);
  const limit = checkRateLimit(`${ROUTE}:${address}`, LIMIT_PER_MINUTE, 60_000);
  if (!limit.ok) return busy(limit.retryAfterSeconds);

  try {
    const { rows } = await dbQuery<NameRow>(
      "SELECT status, language_code, full_name_en, full_name_native FROM cards WHERE id = $1",
      [cardId]
    );
    const card = rows[0];
    if (!card) return apiError(404, "Card not found", "CARD_NOT_FOUND");
    if (card.status !== "valid") return apiError(409, "This card is not approved.", "CARD_NOT_VALID");

    const sound = await nameAudio(
      {
        languageCode: card.language_code,
        fullNameEn: card.full_name_en,
        fullNameNative: card.full_name_native,
      },
      address
    );

    // Safari plays audio only from a server that can send parts of it.
    const headers = { "Content-Type": "audio/wav", "Accept-Ranges": "bytes", "Cache-Control": "no-store" };
    const range = byteRange(request.headers.get("range"), sound.length);
    if (range === "bad") {
      return new Response(null, { status: 416, headers: { ...headers, "Content-Range": `bytes */${sound.length}` } });
    }
    const [start, end] = range ?? [0, sound.length - 1];
    return new Response(new Uint8Array(sound.subarray(start, end + 1)), {
      status: range ? 206 : 200,
      headers: {
        ...headers,
        ...(range && { "Content-Range": `bytes ${start}-${end}/${sound.length}` }),
      },
    });
  } catch (err) {
    return err instanceof NameAudioLimitError ? busy(err.retryAfterSeconds) : voiceErrorResponse(ROUTE, err);
  }
}
