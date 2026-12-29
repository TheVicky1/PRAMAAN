import { NextResponse } from "next/server";
import { z } from "zod";
import { checkRateLimit, clientIp } from "@/lib/intake/guards";
import { LanguageCodeSchema, apiError, voiceErrorResponse } from "@/lib/intake/voice-http";
import { helloAudio } from "@/lib/voice/hello";
import { NameAudioLimitError } from "@/lib/voice/name-audio";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const LIMIT_PER_MINUTE = 60;
const MAX_BODY_BYTES = 2 * 1024;

/** The longest English name a badge can have. */
const MAX_LETTERS = 120;
const MAX_WORDS = 7;
/** Two letters or less, such as the K in "K. Rao", but not a sentence made of them. */
const MAX_SHORT_WORDS = 5;
/** A dot alone is fine: people write "Md.Rafi" and "K.R.Rao". */
const WEB_ADDRESS = /(^|[ .-])www\.|\.(com|net|org|in|co|io|ai|me|app|dev|xyz|info|biz|shop|store|site|online|live|link|ly|tv|gov|edu)(?=$|[ .-])/i;

/** Phones type many kinds of apostrophe, dash and space, and some names have a nickname in quotes, a bracket or "S/o". */
const tidyName = (value: unknown) =>
  typeof value === "string" ? value.normalize("NFC").replace(/[‘’ʼ`´]/g, "'").replace(/[\u2010-\u2015\u2212]/g, "-")
      // Marks nobody can see. The two joiners stay, because Indian scripts need them.
      .replace(/[\u00ad\u200b\u200e\u200f\u202a-\u202e\u2060\u2066-\u2069\ufeff]/g, "")
      .replace(/[\p{Zs}(),/"“”„]/gu, " ").replace(/ +/g, " ").trim() : value;

/**
 * The page is open to anyone, so this keeps the voice to names: letters and the
 * marks found in names, no digits or links, and few words. Initials are counted apart.
 */
const NameSchema = z.string().max(MAX_LETTERS).regex(/^[\p{L}\p{M}\u200c\u200d .'-]*\p{L}[\p{L}\p{M}\u200c\u200d .'-]*$/u)
  .refine((name) => {
    const words = name.split(/[ .-]+/).filter(Boolean);
    const long = words.filter((word) => [...word].length > 2).length;
    return long <= MAX_WORDS && words.length - long <= MAX_SHORT_WORDS && !WEB_ADDRESS.test(name);
  });
const BodySchema = z.object({
  name: z.preprocess(tidyName, NameSchema),
  /** The name in the person's own script, if the page has it. Without it, an English name is converted. */
  nameNative: z.preprocess((value) => tidyName(value) || undefined, NameSchema.optional()),
  languageCode: LanguageCodeSchema,
});

/** The sound for a talking post. Speaks one fixed line, "Hello, I am (name)", and nothing else. */
export async function POST(request: Request): Promise<NextResponse> {
  const declared = Number(request.headers.get("content-length") ?? NaN);
  if (!(declared > 0)) return apiError(411, "Content-Length is required.", "LENGTH_REQUIRED");
  if (declared > MAX_BODY_BYTES) return apiError(413, "The request is too large.", "TOO_LARGE");

  const busy = (retryAfterSeconds: number) =>
    apiError(429, "Too many requests. Please wait and try again.", "RATE_LIMITED", { "Retry-After": String(retryAfterSeconds) });
  const address = clientIp(request);
  const limit = checkRateLimit(`post-voice:${address}`, LIMIT_PER_MINUTE, 60_000);
  if (!limit.ok) return busy(limit.retryAfterSeconds);

  const body = BodySchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return apiError(400, "Send a name of up to 120 letters and one of the 10 languages.", "BAD_REQUEST");

  try {
    const sound = await helloAudio(body.data, address);
    return NextResponse.json({ audioBase64: sound.toString("base64") });
  } catch (err) {
    return err instanceof NameAudioLimitError ? busy(err.retryAfterSeconds) : voiceErrorResponse("post-voice", err);
  }
}
