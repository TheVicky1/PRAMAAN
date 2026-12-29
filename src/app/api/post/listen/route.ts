import { NextResponse } from "next/server";
import { signReadBack } from "@/lib/intake/draft-token";
import { hasAllowedType, isTooLarge, MAX_UPLOAD_BYTES } from "@/lib/intake/guards";
import { AUDIO_MIME_TYPES, LanguageCodeSchema, apiError, voiceErrorResponse } from "@/lib/intake/voice-http";
import { tooMany } from "@/lib/post/http";
import { isEnglish, isIn, nearestInStory } from "@/lib/post/names";
import { ANSWER_LIMIT } from "@/lib/post/posts";
import { bothScripts, understand } from "@/lib/post/writer";
import { transcribeSpeech } from "@/lib/sarvam";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const LIMIT_PER_MINUTE = 40;
const BODY_SLACK_BYTES = 64 * 1024;

/**
 * Hears one answer, spoken (`audio`) or typed (`text`). With `ask=1` it also
 * finds the name and event and gives one question back. Nothing is stored.
 */
export async function POST(request: Request): Promise<NextResponse> {
  const declared = Number(request.headers.get("content-length") ?? NaN);
  if (!(declared > 0)) return apiError(411, "Content-Length is required.", "LENGTH_REQUIRED");
  if (declared > MAX_UPLOAD_BYTES + BODY_SLACK_BYTES) return apiError(413, "Audio is larger than 5 MB.", "AUDIO_TOO_LARGE");
  const limited = tooMany(request, "post-listen", LIMIT_PER_MINUTE);
  if (limited) return limited;

  const form = await request.formData().catch(() => null);
  const language = LanguageCodeSchema.safeParse(form?.get("languageCode"));
  if (!form || !language.success) return apiError(400, "languageCode must be one of the 10 supported codes.", "BAD_LANGUAGE");
  const audio = form.get("audio");
  const typed = form.get("text");

  try {
    let said = typeof typed === "string" ? typed.trim() : "";
    if (audio instanceof Blob && audio.size > 0) {
      if (isTooLarge(audio)) return apiError(413, "Audio is larger than 5 MB.", "AUDIO_TOO_LARGE");
      if (!hasAllowedType(audio, AUDIO_MIME_TYPES)) return apiError(415, "Unsupported audio type.", "BAD_AUDIO_TYPE");
      const heard = await transcribeSpeech({
        audioBuffer: Buffer.from(await audio.arrayBuffer()),
        filename: audio instanceof File && audio.name ? audio.name : "audio",
        mimeType: audio.type,
        languageCode: language.data,
      });
      said = heard.transcript;
    }
    said = [...said].slice(0, ANSWER_LIMIT).join("");
    if (!said) return apiError(422, "We couldn't hear any words. Please try again.", "NOTHING_HEARD");
    if (form.get("ask") !== "1") return NextResponse.json({ said });

    // The question is a bonus. Without it the person still gets their posts.
    const heard = await understand(said, language.data).catch(() => ({ name: "", nameNative: "", event: "", question: "", names: [] }));
    // Their name as they said it is better than one converted back from English, which comes out a little different every time.
    const own = heard.nameNative && isEnglish(heard.name) ? { english: heard.name, native: heard.nameNative } : bothScripts(heard.nameNative || heard.name, language.data);
    const [converted, event] = await Promise.all([own, bothScripts(heard.event, language.data)]);
    // A name copied from the story is right, also one they wrote in English letters. Only a converted one is a letter or two off, and the story has the right letters.
    const copied = heard.nameNative !== "" || isIn(said.toLowerCase(), heard.name.toLowerCase());
    const name = { ...converted, native: (copied ? null : nearestInStory(said, converted.native)) ?? converted.native };
    // Signed, so /api/read-back will say the question out loud.
    const questionToken = heard.question ? signReadBack({ text: heard.question, languageCode: language.data }) : null;
    return NextResponse.json({ said, question: heard.question, questionToken, name: name.english, nameNative: name.native, event: event.english, names: heard.names });
  } catch (err) {
    return voiceErrorResponse("post-listen", err);
  }
}
