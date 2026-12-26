import { resolveSarvamLanguageCode, type LanguageCode } from "@/types/pramaan";
import { SarvamApiError, sarvamFetchJson } from "./client";

export const BULBUL_MAX_CHARS = 2500;

interface BulbulApiResponse {
  audios?: string[];
  request_id?: string;
}

export interface SynthesizeSpeechResult {
  audioBase64: string;
  languageCodeUsed: string;
  truncated: boolean;
}

/**
 * Synthesizes speech using Bulbul v4 Flash (`bulbul:v4-flash`).
 * Enforces the documented 2,500-character limit per request.
 */
export async function synthesizeSpeech(params: {
  text: string;
  languageCode: LanguageCode;
  speaker?: string;
}): Promise<SynthesizeSpeechResult> {
  const ttsLang = resolveSarvamLanguageCode(params.languageCode, "tts");
  const trimmed = params.text.trim();
  if (!trimmed) {
    throw new SarvamApiError("TTS input text cannot be empty.", 400, "/text-to-speech");
  }
  const truncated = trimmed.length > BULBUL_MAX_CHARS;
  const safeText = truncated ? trimmed.slice(0, BULBUL_MAX_CHARS) : trimmed;

  const data = await sarvamFetchJson<BulbulApiResponse>("/text-to-speech", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      inputs: [safeText],
      target_language_code: ttsLang,
      model: "bulbul:v4-flash",
      speaker: params.speaker ?? "anushka",
    }),
  });

  return {
    audioBase64: data.audios?.[0] ?? "",
    languageCodeUsed: ttsLang,
    truncated,
  };
}
