import { resolveSarvamLanguageCode, type LanguageCode } from "@/types/pramaan";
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
 * Automatically maps Odia `od-IN` -> `or-IN` for STT endpoints.
 */
export async function transcribeSpeech(
  params: TranscribeSpeechParams
): Promise<TranscribeSpeechResult> {
  const sttLang = resolveSarvamLanguageCode(params.languageCode, "stt");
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
    transcript: (data.transcript ?? "").trim(),
    languageCodeUsed: data.language_code ?? sttLang,
    requestId: data.request_id,
  };
}
