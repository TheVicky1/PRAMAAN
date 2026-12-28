import { NextResponse } from "next/server";
import { z } from "zod";
import { MAX_CLIP_BYTES, MAX_NAME_LENGTH, MAX_TOTAL_CLIP_BYTES, REQUIRED_SLOT, SLOTS, VOLUNTEER_ITEMS, spellingProblem } from "@/lib/agnipariksha/items";
import { judgePath } from "@/lib/agnipariksha/judge-link";
import { AUDIO_EXTENSION } from "@/lib/agnipariksha/runner";
import { saveSubmission, type Submission } from "@/lib/agnipariksha/submit";
import { contentLengthProblem } from "@/lib/intake/content-length";
import { cleanName } from "@/lib/intake/doc-fields";
import { checkRateLimit, clientIp, giveBackRateLimit, hasAllowedType } from "@/lib/intake/guards";
import { LanguageCodeSchema, apiError } from "@/lib/intake/voice-http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Friends on one college network share an address. */
const LIMIT_PER_MINUTE = 20;
/** Anyone can send, and recordings fill the database, so all addresses share one daily limit. */
const EVERYONE = { key: "agnipariksha-submit-all", limit: 200, windowMs: 24 * 60 * 60_000 };

const tooLargeTogether = () => apiError(413, "The recordings are too large together.", "TOO_LARGE");

const Name = z.string().max(MAX_NAME_LENGTH).transform(cleanName);

const AnswersSchema = z.object({
  key: z.string().uuid(),
  languageCode: LanguageCodeSchema,
  agreed: z.literal(true),
  consentPublishName: z.boolean().default(false),
  consentPublishAudio: z.boolean().default(false),
  items: z
    .array(z.object({ slot: z.enum(SLOTS), expectedEn: Name, expectedNative: Name }))
    .max(SLOTS.length)
    .refine((items) => new Set(items.map((item) => item.slot)).size === items.length)
    .refine((items) => items.some((item) => item.slot === REQUIRED_SLOT)),
});

/** A form field is text, so it is parsed as JSON here. Undefined when it isn't JSON. */
function parseJson(value: FormDataEntryValue | null): unknown {
  try {
    return JSON.parse(String(value));
  } catch {
    return undefined;
  }
}

/** Saves one volunteer's names. Public, and stores nothing unless all of it is valid. */
export async function POST(request: Request): Promise<NextResponse> {
  const sizeProblem = contentLengthProblem(request, MAX_TOTAL_CLIP_BYTES);
  if (sizeProblem === 411) return apiError(411, "Content-Length is required.", "LENGTH_REQUIRED");
  if (sizeProblem === 413) return tooLargeTogether();

  const limit = checkRateLimit(`agnipariksha-submit:${clientIp(request)}`, LIMIT_PER_MINUTE, 60_000);
  if (!limit.ok) {
    return apiError(429, "Too many requests. Please wait and try again.", "RATE_LIMITED", {
      "Retry-After": String(limit.retryAfterSeconds),
    });
  }

  const form = await request.formData().catch(() => null);
  if (!form) return apiError(400, "Expected multipart form data.", "BAD_FORM");
  const parsed = AnswersSchema.safeParse(parseJson(form.get("answers")));
  if (!parsed.success) return apiError(400, "The answers are not complete.", "BAD_ANSWERS");
  const { items, key, languageCode, consentPublishName, consentPublishAudio } = parsed.data;

  const saved: Submission["items"] = [];
  let totalBytes = 0;
  for (const item of items) {
    const title = VOLUNTEER_ITEMS.find(({ slot }) => slot === item.slot)!.title;
    const problem = spellingProblem(item.expectedEn, item.expectedNative, languageCode);
    if (problem) return apiError(422, `${title}: ${problem}`, "BAD_SPELLING");

    const clip = form.get(`audio_${item.slot}`);
    if (!(clip instanceof Blob) || clip.size === 0) return apiError(422, `${title}: the recording is missing.`, "AUDIO_REQUIRED");
    if (clip.size > MAX_CLIP_BYTES) return apiError(413, `${title}: the recording is too long.`, "AUDIO_TOO_LARGE");
    if (!hasAllowedType(clip, Object.keys(AUDIO_EXTENSION))) return apiError(415, `${title}: this type of recording can't be used.`, "BAD_AUDIO_TYPE");
    totalBytes += clip.size;
    if (totalBytes > MAX_TOTAL_CLIP_BYTES) return tooLargeTogether();
    saved.push({ ...item, audio: Buffer.from(await clip.arrayBuffer()), mime: clip.type });
  }

  // Counted last, so bad requests do not use up everyone's day. Not a 429,
  // because the page would then show the wait in seconds.
  const everyone = checkRateLimit(EVERYONE.key, EVERYONE.limit, EVERYONE.windowMs);
  if (!everyone.ok) {
    return apiError(503, "We have all the names we can take today. Please try again later.", "FULL_TODAY", {
      "Retry-After": String(everyone.retryAfterSeconds),
    });
  }

  try {
    const volunteerId = await saveSubmission({ key, languageCode, consentPublishName, consentPublishAudio, items: saved });
    return NextResponse.json({ judgePath: judgePath(volunteerId) }, { status: 201 });
  } catch (error) {
    giveBackRateLimit(EVERYONE.key);
    // Database messages can repeat the names.
    console.error("agnipariksha-submit failed", error instanceof Error ? error.name : "unknown");
    return apiError(500, "Your answers could not be saved. Please try again.", "SAVE_FAILED");
  }
}
