import { sarvamFetchJson, type SarvamRequestOptions } from "./client";

export type DictatePreset = "none" | "light" | "clean";

export interface DictateClipParams {
  audio: Blob;
  /** App language code (Odia is od-IN here), or "auto" to let Dictate detect. */
  languageCode: string;
  fileName?: string;
  preset?: DictatePreset;
}

export interface DictateCorrection {
  heard: string;
  wrote: string;
  source?: string;
}

export interface DictateClipResult {
  /** Raw speech recognition output. Dictate never edits this. */
  transcript: string;
  /** Finished text. Equals the raw transcript when the finishing step degraded. */
  text: string;
  languageCode: string | null;
  corrections: DictateCorrection[];
  degraded: string | null;
}

interface DictateApiResponse {
  transcript?: string;
  text?: string;
  language_code?: string | null;
  corrections?: DictateCorrection[];
  degraded?: string | null;
}

/** Dictate takes or-IN for Odia. The rest of the app stores od-IN. */
export function toDictateLanguageCode(code: string): string {
  return code === "od-IN" ? "or-IN" : code;
}

/**
 * Sends one clip (30 s or less) to `POST /v2/dictate`.
 * The path has no trailing slash on purpose: the API redirects it to http.
 */
export async function dictateClip(
  params: DictateClipParams,
  options: SarvamRequestOptions = {}
): Promise<DictateClipResult> {
  const form = new FormData();
  form.append("file", params.audio, params.fileName ?? "clip.wav");
  form.append("language_code", toDictateLanguageCode(params.languageCode));
  form.append("style", JSON.stringify({ preset: params.preset ?? "light" }));

  const data = await sarvamFetchJson<DictateApiResponse | undefined>(
    "/v2/dictate",
    { method: "POST", body: form },
    { timeoutMs: 30_000, ...options }
  );

  const transcript = (data?.transcript ?? "").trim();
  return {
    transcript,
    text: (data?.text ?? "").trim() || transcript,
    languageCode: data?.language_code ?? null,
    corrections: Array.isArray(data?.corrections) ? data.corrections : [],
    degraded: data?.degraded ?? null,
  };
}
