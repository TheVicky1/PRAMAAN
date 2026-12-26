// Request parsing and error mapping shared by the two voice routes.

import { NextResponse } from "next/server";
import { z } from "zod";
import { SarvamApiError } from "@/lib/sarvam/client";
import { SUPPORTED_LANGUAGES, type ApiErrorResponse, type LanguageCode } from "@/types/pramaan";
import { MAX_UPLOAD_BYTES, checkRateLimit, clientIp, hasAllowedType, isTooLarge } from "./guards";
import { IntakeError, type AudioInput } from "./voice-pipeline";

export const AUDIO_MIME_TYPES = [
  "audio/webm",
  "audio/ogg",
  "audio/opus",
  "audio/wav",
  "audio/x-wav",
  "audio/wave",
  "audio/mpeg",
  "audio/mp3",
  "audio/mp4",
  "audio/m4a",
  "audio/x-m4a",
  "audio/aac",
  "audio/flac",
] as const;

const LANGUAGE_CODES = SUPPORTED_LANGUAGES.map((l) => l.code) as [LanguageCode, ...LanguageCode[]];
export const LanguageCodeSchema = z.enum(LANGUAGE_CODES);

const FormSchema = z.object({
  eventId: z.string().uuid(),
  languageCode: LanguageCodeSchema,
});

// Multipart overhead on top of the audio itself.
const BODY_SLACK_BYTES = 64 * 1024;

export function apiError(
  status: number,
  error: string,
  code: string,
  headers?: Record<string, string>
): NextResponse<ApiErrorResponse> {
  return NextResponse.json({ error, code }, { status, headers });
}

export type ParsedVoiceForm =
  | { ok: false; response: NextResponse<ApiErrorResponse> }
  | { ok: true; audio: AudioInput; eventId: string; languageCode: LanguageCode; form: FormData };

/**
 * Runs every check that does not need Sarvam or the database. Declared size
 * and the per route and IP rate limit come first, before the body is read.
 * Then form shape, language, and audio size and type.
 */
export async function parseVoiceForm(
  request: Request,
  route: string,
  limitPerMinute: number
): Promise<ParsedVoiceForm> {
  const fail = (response: NextResponse<ApiErrorResponse>): ParsedVoiceForm => ({ ok: false, response });
  const tooLarge = () => fail(apiError(413, "Audio is larger than 5 MB.", "AUDIO_TOO_LARGE"));

  // The size check below needs a declared length, so the body is not read without one.
  const declared = request.headers.get("content-length")?.trim() ?? "";
  if (!/^\d+$/.test(declared)) {
    return fail(apiError(411, "Content-Length is required.", "LENGTH_REQUIRED"));
  }
  if (Number(declared) > MAX_UPLOAD_BYTES + BODY_SLACK_BYTES) return tooLarge();

  // Keyed on route and address only. The event id is chosen by the client.
  const limit = checkRateLimit(`${route}:${clientIp(request)}`, limitPerMinute, 60_000);
  if (!limit.ok) {
    return fail(
      apiError(429, "Too many requests. Please wait and try again.", "RATE_LIMITED", {
        "Retry-After": String(limit.retryAfterSeconds),
      })
    );
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return fail(apiError(400, "Expected multipart form data.", "BAD_FORM"));
  }

  const fields = FormSchema.safeParse({
    eventId: form.get("eventId"),
    languageCode: form.get("languageCode"),
  });
  if (!fields.success) {
    const badLanguage = fields.error.issues.some((issue) => issue.path[0] === "languageCode");
    return fail(
      badLanguage
        ? apiError(400, "languageCode must be one of the 10 supported codes.", "BAD_LANGUAGE")
        : apiError(400, "eventId must be a UUID.", "BAD_EVENT_ID")
    );
  }

  const file = form.get("audio");
  if (!(file instanceof Blob) || file.size === 0) {
    return fail(apiError(400, "An audio file is required in the `audio` field.", "AUDIO_REQUIRED"));
  }
  if (isTooLarge(file)) return tooLarge();
  if (!hasAllowedType(file, AUDIO_MIME_TYPES)) {
    return fail(apiError(415, "Unsupported audio type.", "BAD_AUDIO_TYPE"));
  }

  const { eventId, languageCode } = fields.data;
  const name = file instanceof File && file.name ? file.name : "audio";
  return {
    ok: true,
    audio: { buffer: Buffer.from(await file.arrayBuffer()), filename: name, mimeType: file.type },
    eventId,
    languageCode,
    form,
  };
}

/** Maps pipeline failures to a response. Logs status and endpoint only. */
export function voiceErrorResponse(route: string, err: unknown): NextResponse<ApiErrorResponse> {
  if (err instanceof IntakeError) {
    return apiError(err.status, err.message, err.code);
  }
  if (err instanceof SarvamApiError && err.endpoint === "config") {
    console.error(`[${route}] Sarvam API key is missing`);
    return apiError(500, "The server is not configured for speech services.", "SERVER_NOT_CONFIGURED");
  }
  if (err instanceof SarvamApiError) {
    console.error(`[${route}] Sarvam call failed`, err.status, err.endpoint);
    if (err.endpoint === "/speech-to-text" && (err.status === 400 || err.status === 422)) {
      return apiError(
        422,
        "The recording could not be used. It may be too long, unreadable or in an unsupported format. Please record again.",
        "AUDIO_REJECTED"
      );
    }
    if (err.status === 429) {
      return apiError(503, "The speech service is busy. Please try again in a few seconds.", "UPSTREAM_BUSY", {
        "Retry-After": "5",
      });
    }
    return err.status === 504
      ? apiError(504, "The speech service took too long. Please try again.", "SARVAM_TIMEOUT")
      : apiError(502, "The speech service failed. Please try again.", "SARVAM_ERROR");
  }
  console.error(`[${route}] failed`, err instanceof Error ? err.name : "unknown");
  return apiError(500, "Something went wrong. Please try again.", "INTERNAL_ERROR");
}
