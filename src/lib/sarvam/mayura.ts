import { resolveSarvamLanguageCode, type LanguageCode } from "@/types/pramaan";
import { sarvamFetchJson } from "./client";

interface TranslateResponse {
  translated_text?: string;
}

interface TransliterateResponse {
  transliterated_text?: string;
}

/**
 * Translates text using Sarvam Mayura / Translate (`translate`).
 */
export async function translateText(params: {
  input: string;
  sourceLanguageCode: LanguageCode | "en-IN";
  targetLanguageCode: LanguageCode | "en-IN";
}): Promise<string> {
  const source =
    params.sourceLanguageCode === "en-IN"
      ? "en-IN"
      : resolveSarvamLanguageCode(params.sourceLanguageCode, "translate");
  const target =
    params.targetLanguageCode === "en-IN"
      ? "en-IN"
      : resolveSarvamLanguageCode(params.targetLanguageCode, "translate");

  const data = await sarvamFetchJson<TranslateResponse>("/translate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      input: params.input,
      source_language_code: source,
      target_language_code: target,
      model: "mayura:v1",
      mode: "formal",
    }),
  });

  return (data?.translated_text ?? params.input).trim();
}

/**
 * Transliterates a person's name between English and an Indian script.
 */
export async function transliterateName(params: {
  input: string;
  sourceLanguageCode: LanguageCode | "en-IN";
  targetLanguageCode: LanguageCode | "en-IN";
}): Promise<string> {
  const source =
    params.sourceLanguageCode === "en-IN"
      ? "en-IN"
      : resolveSarvamLanguageCode(params.sourceLanguageCode, "translate");
  const target =
    params.targetLanguageCode === "en-IN"
      ? "en-IN"
      : resolveSarvamLanguageCode(params.targetLanguageCode, "translate");

  const data = await sarvamFetchJson<TransliterateResponse>("/transliterate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      input: params.input,
      source_language_code: source,
      target_language_code: target,
      spoken_form: false,
    }),
  });

  return (data?.transliterated_text ?? params.input).trim();
}
