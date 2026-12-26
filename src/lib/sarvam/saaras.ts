import type { LanguageCode } from "@/types/pramaan";
import { sarvamFetchJson } from "./client";

export interface TranscribeSpeechParams {
  audioBuffer: Buffer;
  filename: string;
  mimeType: string;
  languageCode: LanguageCode;
  mode?: "transcribe" | "translate" | "verbatim" | "translit" | "codemix";
}

export interface TranscribeSpeechResult {
  transcript: string;
  languageCodeUsed: string;
  requestId?: string;
}

interface SaarasApiResponse {
  transcript?: string;
  language_code?: string;
  request_id?: string;
}

/**
 * Transcribes spoken audio using Sarvam Saaras (`saaras:v4`).
 * The REST endpoint takes Odia as `od-IN` and answers 400 to `or-IN`
 * (checked against the live API, 26 Dec 2026). `or-IN` is only for
 * realtime STT and Dictate, so the code is sent as it is.
 */
export async function transcribeSpeech(
  params: TranscribeSpeechParams
): Promise<TranscribeSpeechResult> {
  const sttLang = params.languageCode;
  const form = new FormData();
  const blob = new Blob([new Uint8Array(params.audioBuffer)], {
    type: params.mimeType,
  });

  form.append("file", blob, params.filename);
  form.append("model", "saaras:v4");
  form.append("language_code", sttLang);
  form.append("mode", params.mode ?? "codemix");

  const data = await sarvamFetchJson<SaarasApiResponse>("/speech-to-text", {
    method: "POST",
    body: form,
  });

  return {
    transcript: (data?.transcript ?? "").trim(),
    languageCodeUsed: data?.language_code ?? sttLang,
    requestId: data?.request_id,
  };
}
