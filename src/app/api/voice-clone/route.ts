import { NextResponse } from "next/server";
import {
  MAX_UPLOAD_BYTES,
  checkRateLimit,
  clientIp,
  hasAllowedType,
  isTooLarge,
} from "@/lib/intake/guards";
import { isValidUuid } from "@/lib/safety/gov-id-guard";
import { SarvamApiError } from "@/lib/sarvam";
import { SarvamVoiceError } from "@/lib/sarvam/voices";
import {
  CONSENT_REQUIRED_MESSAGE,
  VoiceCloneError,
  cloneVoiceForCard,
  hasExplicitConsent,
} from "@/lib/voice/clone-voice";
import type { ApiErrorResponse } from "@/types/pramaan";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Formats listed for POST /voices/create. WebM is not on that list.
const SAMPLE_TYPES = [
  "audio/wav",
  "audio/x-wav",
  "audio/wave",
  "audio/mpeg",
  "audio/mp3",
  "audio/flac",
  "audio/x-flac",
  "audio/ogg",
  "audio/opus",
  "audio/aac",
] as const;

const RATE_LIMIT = 3;
const RATE_WINDOW_MS = 10 * 60 * 1000;

function fail(
  status: number,
  error: string,
  code?: string,
  headers?: Record<string, string>
): NextResponse<ApiErrorResponse> {
  return NextResponse.json(code ? { error, code } : { error }, { status, headers });
}

function sarvamFailure(err: SarvamApiError): NextResponse<ApiErrorResponse> {
  const voiceError = err instanceof SarvamVoiceError ? err : null;
  if (err.status === 422 && voiceError?.code !== "INVALID_REQUEST") {
    const reasons = voiceError?.failureReasons.join(" ") ?? "";
    const message =
      [voiceError?.apiMessage, reasons].filter(Boolean).join(" ") ||
      "The sample could not be used. Record 10 to 15 seconds of clear speech in a quiet place.";
    return fail(422, message, "SAMPLE_REJECTED");
  }
  if (err.status === 403 && voiceError?.code === "TIER_LIMIT_REACHED") {
    return fail(
      503,
      "Voice cloning is full right now. Please try again later.",
      "VOICE_LIMIT_REACHED"
    );
  }
  if (err.status === 504) {
    return fail(504, "The voice service took too long. Try again.", "SARVAM_TIMEOUT");
  }
  if (err.endpoint === "config") {
    return fail(503, "Voice cloning is not configured on this server.", "NOT_CONFIGURED");
  }
  return fail(502, "The voice service failed. Try again.", "SARVAM_ERROR");
}

export async function POST(request: Request): Promise<NextResponse> {
  if (!(request.headers.get("content-type") ?? "").includes("multipart/form-data")) {
    return fail(415, "Send multipart/form-data with sample, cardId and consent.");
  }
  // One megabyte of slack for the multipart framing and the text fields.
  if (Number(request.headers.get("content-length") ?? 0) > MAX_UPLOAD_BYTES + 1024 * 1024) {
    return fail(413, "The sample is too large. The limit is 5 MB.");
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return fail(400, "Invalid form data");
  }

  // Consent comes first. Nothing below looks at the sample, the database or
  // Sarvam until the holder's consent is on the request.
  if (!hasExplicitConsent(form.get("consent"))) {
    return fail(403, CONSENT_REQUIRED_MESSAGE, "CONSENT_REQUIRED");
  }

  const cardId = form.get("cardId");
  if (typeof cardId !== "string" || !isValidUuid(cardId)) {
    return fail(400, "cardId must be a valid card id.");
  }

  const limit = checkRateLimit(
    `voice-clone:${clientIp(request)}:${cardId}`,
    RATE_LIMIT,
    RATE_WINDOW_MS
  );
  if (!limit.ok) {
    return fail(429, "Too many voice samples for this card. Try again later.", "RATE_LIMITED", {
      "Retry-After": String(limit.retryAfterSeconds),
    });
  }

  const sample = form.get("sample");
  if (!(sample instanceof File) || sample.size === 0) {
    return fail(400, "A voice sample file is required in the sample field.");
  }
  if (isTooLarge(sample)) {
    return fail(413, "The sample is too large. The limit is 5 MB.");
  }
  if (!hasAllowedType(sample, SAMPLE_TYPES)) {
    return fail(415, "Unsupported sample format. Send WAV, MP3, FLAC, OPUS or AAC audio.");
  }

  try {
    const result = await cloneVoiceForCard({ cardId, sample, fileName: sample.name });
    return NextResponse.json({ cardId: result.cardId, voiceCloned: true }, { status: 201 });
  } catch (err) {
    if (err instanceof VoiceCloneError) {
      const status =
        err.code === "CARD_NOT_FOUND" ? 404 : err.code === "CARD_REVOKED" ? 409 : 500;
      return fail(status, err.message, err.code);
    }
    if (err instanceof SarvamApiError) {
      return sarvamFailure(err);
    }
    console.error("voice-clone: unexpected failure", err instanceof Error ? err.name : "unknown");
    return fail(500, "Voice cloning failed.");
  }
}
