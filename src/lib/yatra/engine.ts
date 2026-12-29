import { isEntirelyInScript } from "@/lib/intake/doc-fields";
import { synthesizeSpeech, transliterateName } from "@/lib/sarvam";
import type { LanguageCode } from "@/types/pramaan";
import { tidySpelling } from "./names";
import type { StopId, StopResult, YatraStop } from "./stops";

/** A local voice for each stop. */
const SPEAKERS: Record<StopId, string> = {
  kolkata: "roopa_bn_conversational",
  chennai: "gokul_ta_narration",
  bengaluru: "suchitra_kn_narration",
  hyderabad: "kavitha_te_narration",
  mumbai: "ishita_mr_conversational",
  amritsar: "anand_pa_customer",
};

/**
 * Sarvam allows 60 script conversions a minute and one journey needs 12, so
 * recent results are kept in memory. The same name can come back with another
 * spelling on a later call, so a repeat may differ once it leaves this cache.
 */
const MAX_CACHED = 200;
const cache = new Map<string, StopResult>();

export function clearYatraCache(): void {
  cache.clear();
}

async function convert(
  input: string,
  from: LanguageCode | "en-IN",
  to: LanguageCode | "en-IN"
): Promise<string> {
  const output = await transliterateName({ input, sourceLanguageCode: from, targetLanguageCode: to });
  // transliterateName hands back its input when Sarvam sends no text. Showing
  // that would claim the name survived a stop it never reached.
  if (!output || output === input) throw new Error("no_transliteration");
  // Sarvam sometimes leaves a few English letters on the end. A board must show one script only.
  if (to !== "en-IN" && !isEntirelyInScript(output, to)) throw new Error("no_transliteration");
  return output;
}

async function speak(native: string, stop: YatraStop): Promise<string | null> {
  try {
    const { audioBase64 } = await synthesizeSpeech({
      text: `${native}.`,
      languageCode: stop.languageCode,
      speaker: SPEAKERS[stop.id],
      model: process.env.YATRA_TTS_MODEL?.trim() || undefined,
    });
    return audioBase64;
  } catch (error) {
    // Only the class name: Sarvam's own message can repeat the model setting.
    console.error("Yatra voice failed at", stop.id, error instanceof Error ? error.name : "unknown");
    return null;
  }
}

/** An answer we already have. It costs nothing, so it needs no limit. */
export function rememberedStop(name: string, stop: YatraStop): StopResult | undefined {
  return cache.get(`${stop.id}:${name}`);
}

/** Writes the name in the local script, says it, and writes it back in English. */
export async function visitStop(name: string, stop: YatraStop): Promise<StopResult> {
  const cached = rememberedStop(name, stop);
  if (cached) return cached;

  const native = await convert(name, "en-IN", stop.languageCode);
  const [returned, audioBase64] = await Promise.all([
    convert(native, stop.languageCode, "en-IN"),
    speak(native, stop),
  ]);
  // The next stop starts from this spelling, so it must pass the same check.
  const english = tidySpelling(returned);
  if (!english) throw new Error("unusable_spelling");
  const result = { native, english, audioBase64 };
  if (audioBase64) {
    if (cache.size >= MAX_CACHED) cache.delete(cache.keys().next().value!);
    cache.set(`${stop.id}:${name}`, result);
  }
  return result;
}
