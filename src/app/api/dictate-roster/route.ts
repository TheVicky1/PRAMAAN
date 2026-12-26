import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedOrganiser } from "@/lib/auth/session";
import { dbQuery } from "@/lib/db/pool";
import { contentLengthProblem } from "@/lib/intake/content-length";
import {
  MAX_UPLOAD_BYTES,
  checkRateLimit,
  hasAllowedType,
  isTooLarge,
} from "@/lib/intake/guards";
import {
  EmptyTranscriptError,
  ModelOutputError,
  buildRosterDraft,
} from "@/lib/roster/dictate-roster";
import { SarvamApiError } from "@/lib/sarvam";
import type { ApiErrorResponse } from "@/types/pramaan";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const AUDIO_TYPES = [
  "audio/wav",
  "audio/x-wav",
  "audio/wave",
  "audio/mpeg",
  "audio/mp3",
  "audio/mp4",
  "audio/m4a",
  "audio/x-m4a",
  "audio/aac",
  "audio/ogg",
  "audio/opus",
  "audio/flac",
  "audio/webm",
  "video/webm",
] as const;

const InputSchema = z.object({
  eventId: z.string().uuid(),
  languageCode: z.enum([
    "hi-IN", "ta-IN", "te-IN", "kn-IN", "ml-IN", "bn-IN",
    "mr-IN", "gu-IN", "pa-IN", "od-IN", "en-IN", "auto",
  ]),
});

const RATE_LIMIT = 10;
const RATE_WINDOW_MS = 60 * 1000;

function fail(
  status: number,
  error: string,
  code?: string,
  headers?: Record<string, string>
): NextResponse<ApiErrorResponse> {
  return NextResponse.json(code ? { error, code } : { error }, { status, headers });
}

interface EventOwnerRow {
  organiser_id: string;
  theme_config: { fields?: unknown } | null;
}

export async function POST(request: Request): Promise<NextResponse> {
  const session = await getAuthenticatedOrganiser();
  if (!session) {
    return fail(401, "Unauthorized");
  }

  const limit = checkRateLimit(
    `dictate-roster:${session.organiserId}`,
    RATE_LIMIT,
    RATE_WINDOW_MS
  );
  if (!limit.ok) {
    return fail(429, "Too many dictations. Try again in a minute.", "RATE_LIMITED", {
      "Retry-After": String(limit.retryAfterSeconds),
    });
  }

  if (!(request.headers.get("content-type") ?? "").includes("multipart/form-data")) {
    return fail(415, "Send multipart/form-data with audio, eventId and languageCode.");
  }
  const sizeProblem = contentLengthProblem(request, MAX_UPLOAD_BYTES);
  if (sizeProblem === 411) {
    return fail(411, "A Content-Length header is required.");
  }
  if (sizeProblem === 413) {
    return fail(413, "The recording is too large. The limit is 5 MB.");
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return fail(400, "Invalid form data");
  }

  const input = InputSchema.safeParse({
    eventId: form.get("eventId"),
    languageCode: form.get("languageCode"),
  });
  if (!input.success) {
    return fail(400, "eventId must be an event id and languageCode a supported language.");
  }

  const audio = form.get("audio");
  if (!(audio instanceof File) || audio.size === 0) {
    return fail(400, "A recording is required in the audio field.");
  }
  if (isTooLarge(audio)) {
    return fail(413, "The recording is too large. The limit is 5 MB.");
  }
  if (!hasAllowedType(audio, AUDIO_TYPES)) {
    return fail(415, "Unsupported audio format. Send WAV, MP3, M4A, OGG, FLAC or WebM audio.");
  }

  try {
    const event = await dbQuery<EventOwnerRow>(
      `SELECT organiser_id, theme_config FROM events WHERE id = $1`,
      [input.data.eventId]
    );
    const row = event.rows[0];
    // Another organiser's event gets the same answer as a missing one, as in
    // cards/[cardId], so event ids cannot be probed.
    if (!row || row.organiser_id !== session.organiserId) {
      return fail(404, "Event not found");
    }

    const themeFields = row.theme_config?.fields;
    const eventFields = Array.isArray(themeFields)
      ? themeFields.map((field) => String(field).trim()).filter(Boolean)
      : [];

    const draft = await buildRosterDraft({
      audio,
      fileName: audio.name,
      languageCode: input.data.languageCode,
      eventFields,
    });
    return NextResponse.json(draft);
  } catch (err) {
    if (err instanceof EmptyTranscriptError) {
      return fail(422, `${err.message} Record again, closer to the microphone.`, "EMPTY_TRANSCRIPT");
    }
    if (err instanceof ModelOutputError) {
      console.error("dictate-roster: model output invalid:", err.message, "reply length", err.replyLength);
      return fail(502, "The roster could not be read from the dictation. Try again.", "MODEL_OUTPUT_INVALID");
    }
    if (err instanceof SarvamApiError) {
      if (err.endpoint === "/v2/dictate" && (err.status === 400 || err.status === 413)) {
        return fail(
          400,
          "Sarvam could not use this recording. Clips must be 30 seconds or shorter and in a supported audio format. Dictate a shorter list and send the rest in a second clip.",
          "AUDIO_REJECTED"
        );
      }
      if (err.status === 504) {
        return fail(504, "Dictation took too long. Try again.", "SARVAM_TIMEOUT");
      }
      if (err.endpoint === "config") {
        return fail(503, "Dictation is not configured on this server.", "NOT_CONFIGURED");
      }
      return fail(502, "The dictation service failed. Try again.", "SARVAM_ERROR");
    }
    console.error("dictate-roster: unexpected failure", err instanceof Error ? err.name : "unknown");
    return fail(500, "Failed to build the roster draft.");
  }
}
