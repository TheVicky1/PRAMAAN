import {
  SarvamApiError,
  sarvamFetchJson,
  type SarvamRequestOptions,
} from "./client";

export const CLONE_TEXT_MAX_CHARS = 1000;

/** A voices API failure with the error code and message Sarvam sent. */
export class SarvamVoiceError extends SarvamApiError {
  /** For example VALIDATION_FAILED, INVALID_REQUEST, TIER_LIMIT_REACHED. */
  readonly code: string | null;
  readonly apiMessage: string | null;
  readonly failureReasons: string[];

  constructor(source: SarvamApiError) {
    super(source.message, source.status, source.endpoint, source.details);
    this.name = "SarvamVoiceError";
    const parsed = parseErrorDetails(source.details);
    this.code = parsed.code;
    this.apiMessage = parsed.message;
    this.failureReasons = parsed.failureReasons;
  }
}

function parseErrorDetails(details?: string): {
  code: string | null;
  message: string | null;
  failureReasons: string[];
} {
  if (!details) return { code: null, message: null, failureReasons: [] };
  try {
    const body = JSON.parse(details) as {
      error?: { code?: unknown; message?: unknown; failure_reasons?: unknown };
    };
    const error = body.error ?? {};
    return {
      code: typeof error.code === "string" ? error.code : null,
      message: typeof error.message === "string" ? error.message : null,
      failureReasons: Array.isArray(error.failure_reasons)
        ? error.failure_reasons.map((reason) => String(reason))
        : [],
    };
  } catch {
    // The client keeps only the first 500 characters, so the JSON may be cut.
    return {
      code: details.match(/"code"\s*:\s*"([^"]+)"/)?.[1] ?? null,
      message: details.match(/"message"\s*:\s*"([^"]+)"/)?.[1] ?? null,
      failureReasons: [],
    };
  }
}

async function withVoiceErrors<T>(call: () => Promise<T>): Promise<T> {
  try {
    return await call();
  } catch (error) {
    if (error instanceof SarvamApiError && !(error instanceof SarvamVoiceError)) {
      throw new SarvamVoiceError(error);
    }
    throw error;
  }
}

export interface CreateVoiceParams {
  sample: Blob;
  name: string;
  /** Language of the sample, for example hi-IN. */
  language: string;
  fileName?: string;
}

export interface CreateVoiceResult {
  voiceId: string;
  referenceText: string | null;
}

interface CreateVoiceApiResponse {
  data?: { voice_id?: string; reference_text?: string };
}

/**
 * Saves a cloned voice with `POST /voices/create`. Never retried: a retry after
 * a lost response could save the same voice twice and use up two slots.
 */
export async function createVoice(
  params: CreateVoiceParams,
  options: SarvamRequestOptions = {}
): Promise<CreateVoiceResult> {
  const form = new FormData();
  form.append("file", params.sample, params.fileName ?? "sample.wav");
  form.append("name", params.name.slice(0, 100));
  form.append("language", params.language);

  const data = await withVoiceErrors(() =>
    sarvamFetchJson<CreateVoiceApiResponse | undefined>(
      "/voices/create",
      { method: "POST", body: form },
      { timeoutMs: 45_000, ...options, retries: 0 }
    )
  );

  const voiceId = data?.data?.voice_id?.trim();
  if (!voiceId) {
    throw new SarvamVoiceError(
      new SarvamApiError("Sarvam returned no voice_id", 502, "/voices/create")
    );
  }
  return { voiceId, referenceText: data?.data?.reference_text ?? null };
}

export interface SpeakWithClonedVoiceParams {
  voiceId: string;
  text: string;
  languageCode?: string;
}

export interface SpeakWithClonedVoiceResult {
  audioBase64: string;
  durationSeconds: number | null;
}

interface CloneApiResponse {
  audio_b64?: string;
  audio?: string;
  audio_duration?: number | null;
}

/** Speaks `text` in a saved voice with `POST /voices/clone`. */
export async function speakWithClonedVoice(
  params: SpeakWithClonedVoiceParams,
  options: SarvamRequestOptions = {}
): Promise<SpeakWithClonedVoiceResult> {
  const text = params.text.trim();
  if (!text || text.length > CLONE_TEXT_MAX_CHARS) {
    throw new SarvamVoiceError(
      new SarvamApiError(
        `Text must be 1 to ${CLONE_TEXT_MAX_CHARS} characters`,
        400,
        "/voices/clone"
      )
    );
  }

  const form = new FormData();
  form.append("voice_id", params.voiceId);
  form.append("text", text);
  if (params.languageCode) {
    form.append("language_code", params.languageCode);
  }

  const data = await withVoiceErrors(() =>
    sarvamFetchJson<CloneApiResponse | undefined>(
      "/voices/clone",
      { method: "POST", body: form },
      { timeoutMs: 30_000, ...options }
    )
  );

  const audioBase64 = data?.audio_b64 ?? data?.audio ?? "";
  if (!audioBase64) {
    throw new SarvamVoiceError(
      new SarvamApiError("Sarvam returned no audio", 502, "/voices/clone")
    );
  }
  return { audioBase64, durationSeconds: data?.audio_duration ?? null };
}

/**
 * Deletes a saved voice with `DELETE /voices/delete/{id}`. The API answers
 * 204 with no body. A 404 also counts as done, because the voice is already
 * gone.
 */
export async function deleteVoice(
  voiceId: string,
  options: SarvamRequestOptions = {}
): Promise<void> {
  try {
    await sarvamFetchJson<unknown>(
      `/voices/delete/${encodeURIComponent(voiceId)}`,
      { method: "DELETE" },
      options
    );
  } catch (error) {
    if (error instanceof SarvamApiError && error.status === 404) return;
    throw error instanceof SarvamApiError && !(error instanceof SarvamVoiceError)
      ? new SarvamVoiceError(error)
      : error;
  }
}
