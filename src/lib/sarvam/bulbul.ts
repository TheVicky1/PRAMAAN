import { resolveSarvamLanguageCode, type LanguageCode } from "@/types/pramaan";
import { SarvamApiError, sarvamFetchJson } from "./client";

export const BULBUL_MAX_CHARS = 2500;

/**
 * Default `bulbul:v4-flash` voice per language. v4-flash speaker ids have the
 * form `<name>_<lang>_<style>`; the older bare names (`anushka`) get a 400.
 * Each id below was accepted by the live API on 26 Dec 2026.
 */
export const BULBUL_DEFAULT_SPEAKERS: Record<LanguageCode, string> = {
  "hi-IN": "aparna_hi_customer",
  "ta-IN": "nila_ta_customer",
  "te-IN": "bindu_te_customer",
  "kn-IN": "sahana_kn_customer",
  "ml-IN": "sreejith_ml_customer",
  "bn-IN": "roopa_bn_conversational",
  "mr-IN": "ishita_mr_conversational",
  "gu-IN": "pooja_gu_customer",
  "pa-IN": "anand_pa_customer",
  "od-IN": "subhashree_or_customer",
};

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
 * Returns base64 WAV.
 */
export async function synthesizeSpeech(params: {
  text: string;
  languageCode: LanguageCode;
  speaker?: string;
  model?: string;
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
      text: safeText,
      language_code: ttsLang,
      model: params.model ?? "bulbul:v4-flash",
      speaker: params.speaker ?? BULBUL_DEFAULT_SPEAKERS[params.languageCode],
    }),
  });

  const audioBase64 = data?.audios?.[0];
  if (!audioBase64) {
    throw new SarvamApiError("Bulbul returned no audio.", 502, "/text-to-speech");
  }

  return { audioBase64, languageCodeUsed: ttsLang, truncated };
}
