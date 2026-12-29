import { NextResponse } from "next/server";
import { contentLengthProblem } from "@/lib/intake/content-length";
import {
  MAX_UPLOAD_BYTES,
  checkRateLimit,
  clientIp,
  hasAllowedType,
  isTooLarge,
} from "@/lib/intake/guards";
import { ownsCard } from "@/lib/participant/cards";
import { fromAnotherSite, notLoggedIn } from "@/lib/participant/http";
import { currentParticipant } from "@/lib/participant/session";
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

// Formats listed for POST /voices/create. OGG and WebM are not on that list.
const SAMPLE_TYPES = [
  "audio/wav",
  "audio/x-wav",
  "audio/wave",
  "audio/mpeg",
  "audio/mp3",
  "audio/flac",
  "audio/x-flac",
  "audio/opus",
  "audio/aac",
] as const;

const MAX_REASONS = 5;
const MAX_REASON_CHARS = 200;

const UNSUPPORTED_SAMPLE_MESSAGE =
  "Unsupported sample format. Accepted types: WAV, MP3, FLAC, OPUS, AAC. Browser WebM recordings must be converted to WAV first.";

// Keyed on the caller's address only. The card id is chosen by the caller, so
// it must not be part of the key.
const RATE_LIMIT = 10;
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
  if (err.status === 422 && voiceError?.code === "VALIDATION_FAILED") {
    // Only Sarvam's failure reasons are passed on, capped. Its message and
    // the rest of its body stay on the server.
    const reasons = voiceError.failureReasons
      .slice(0, MAX_REASONS)
      .map((reason) => Array.from(reason.trim()).slice(0, MAX_REASON_CHARS).join(""))
      .filter(Boolean)
      .join(" ");
    return fail(
      422,
      `The sample could not be used. ${reasons || "Record 10 to 15 seconds of clear speech in a quiet place."}`,
      "SAMPLE_REJECTED"
    );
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
  const sizeProblem = contentLengthProblem(request, MAX_UPLOAD_BYTES);
  if (sizeProblem === 411) {
    return fail(411, "A Content-Length header is required.");
  }
  if (sizeProblem === 413) {
    return fail(413, "The sample is too large. The limit is 5 MB.");
  }

  // The card id is in every QR code, so it proves nothing. Only the person who
  // saved the badge to their account may give it a voice.
  const elsewhere = fromAnotherSite(request);
  if (elsewhere) return elsewhere;
  const participant = await currentParticipant();
  if (!participant) return notLoggedIn();

  const limit = checkRateLimit(`voice-clone:${clientIp(request)}`, RATE_LIMIT, RATE_WINDOW_MS);
  if (!limit.ok) {
    return fail(429, "Too many voice samples from this network. Try again later.", "RATE_LIMITED", {
      "Retry-After": String(limit.retryAfterSeconds),
    });
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return fail(400, "Invalid form data");
  }

  // Consent is the first thing read from the form. Nothing below looks at the
  // sample, the database or Sarvam until the holder's consent is on the request.
  if (!hasExplicitConsent(form.get("consent"))) {
    return fail(403, CONSENT_REQUIRED_MESSAGE, "CONSENT_REQUIRED");
  }

  const cardId = form.get("cardId");
  if (typeof cardId !== "string" || !isValidUuid(cardId)) {
    return fail(400, "cardId must be a valid card id.");
  }

  try {
    if (!(await ownsCard(cardId, participant.id))) {
      return fail(404, "This badge is not in your account.", "CARD_NOT_FOUND");
    }
  } catch (err) {
    console.error("voice-clone: ownership check failed", err instanceof Error ? err.name : "unknown");
    return fail(500, "Voice cloning failed.");
  }

  const sample = form.get("sample");
  if (!(sample instanceof File) || sample.size === 0) {
    return fail(400, "A voice sample file is required in the sample field.");
  }
  if (isTooLarge(sample)) {
    return fail(413, "The sample is too large. The limit is 5 MB.");
  }
  if (!hasAllowedType(sample, SAMPLE_TYPES)) {
    return fail(415, UNSUPPORTED_SAMPLE_MESSAGE);
  }

  try {
    const result = await cloneVoiceForCard({ cardId, sample, fileName: sample.name });
    return NextResponse.json({ cardId: result.cardId, voiceCloned: true }, { status: 201 });
  } catch (err) {
    if (err instanceof VoiceCloneError) {
      const status =
        err.code === "CARD_NOT_FOUND" ? 404 : err.code === "SAVE_FAILED" ? 500 : 409;
      return fail(status, err.message, err.code);
    }
    if (err instanceof SarvamApiError) {
      return sarvamFailure(err);
    }
    console.error("voice-clone: unexpected failure", err instanceof Error ? err.name : "unknown");
    return fail(500, "Voice cloning failed.");
  }
}
