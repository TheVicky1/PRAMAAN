import { dbQuery } from "@/lib/db/pool";
import { checkRateLimit } from "@/lib/intake/guards";
import { lookupFixes, spokenName } from "@/lib/intake/voice-pipeline";
import { take } from "@/lib/post/share";
import { transliterateName } from "@/lib/sarvam";
import type { LanguageCode } from "@/types/pramaan";
import { soundKeeper } from "./name-audio";

export const NEW_HELLOS_PER_DAY = 1000;
/** So one person can't use up the day for everyone. A whole college can share one address, so it is not small. */
export const NEW_HELLOS_PER_ADDRESS = 200;
/** The most that voices may use of the conversions all posts share. */
export const CONVERSIONS_PER_MINUTE = 20;
const CONVERSIONS_PER_DAY = 2000;
const MAX_CONVERSIONS_KEPT = 1000;

/** One sound is about 130 KB, so only the latest ones are kept. */
const hellos = soundKeeper({ name: "hello-audio", perDay: NEW_HELLOS_PER_DAY, perAddress: NEW_HELLOS_PER_ADDRESS, maxKept: 100 });
const converted = new Map<string, string>();

/** For tests. */
export function clearHelloCache(): void {
  hellos.clear();
  converted.clear();
}

/** "Hello, I am" in each language. None of them shows if the speaker is a man or a woman. */
const HELLO: Record<LanguageCode, [before: string, after: string]> = {
  "hi-IN": ["नमस्ते, मैं ", " हूँ।"],
  "ta-IN": ["வணக்கம், நான் ", "."],
  "te-IN": ["నమస్కారం, నేను ", "."],
  "kn-IN": ["ನಮಸ್ಕಾರ, ನಾನು ", "."],
  "ml-IN": ["നമസ്കാരം, ഞാൻ ", "."],
  "bn-IN": ["নমস্কার, আমি ", "।"],
  "mr-IN": ["नमस्कार, मी ", "."],
  "gu-IN": ["નમસ્તે, હું ", " છું."],
  "pa-IN": ["ਸਤ ਸ੍ਰੀ ਅਕਾਲ, ਮੈਂ ", " ਹਾਂ।"],
  "od-IN": ["ନମସ୍କାର, ମୁଁ ", "।"],
};

export function helloLine(name: string, languageCode: LanguageCode): string {
  const [before, after] = HELLO[languageCode];
  return `${before}${name}${after}`;
}

const isLatin = (name: string) => !/[^\p{Script=Latin}\P{L}]/u.test(name);

/** The name in the person's own script, which the voices read best. As typed when it can't be converted. */
async function inOwnScript(name: string, languageCode: LanguageCode, address: string): Promise<string> {
  if (!isLatin(name)) return name;
  const key = `${languageCode}:${name.toLowerCase()}`;
  const known = converted.get(key);
  if (known) return known;
  // First, so an address that is at its limit takes nothing from what everyone shares. A new voice needs one conversion at most.
  if (!checkRateLimit(`hello-conversions:${address}`, NEW_HELLOS_PER_ADDRESS, 24 * 60 * 60_000).ok) return name;
  if (!checkRateLimit("hello-conversions", CONVERSIONS_PER_MINUTE, 60_000).ok) return name;
  if (!checkRateLimit("hello-conversions-all", CONVERSIONS_PER_DAY, 24 * 60 * 60_000).ok) return name;
  try {
    take("scripts", 1);
  } catch {
    return name;
  }
  const native = await transliterateName({ input: name, sourceLanguageCode: "en-IN", targetLanguageCode: languageCode }).catch(() => "");
  if (!native) return name;
  if (converted.size >= MAX_CONVERSIONS_KEPT) converted.delete(converted.keys().next().value!);
  converted.set(key, native);
  return native;
}

/** "Hello, I am (name)" as WAV, with the voice and the name fixes of "Hear this name". */
export async function helloAudio({ name, nameNative, languageCode }: { name: string; nameNative?: string; languageCode: LanguageCode }, address: string): Promise<Buffer> {
  // The page sends the English name twice when it could not convert it.
  const native = nameNative && !isLatin(nameNative) ? nameNative : await inOwnScript(name, languageCode, address);
  const fixes = await lookupFixes({ languageCode, fullNameEn: name, fullNameNative: native }, { dbQuery });
  return hellos.get({ text: helloLine(spokenName(name, native, fixes), languageCode), languageCode }, address);
}
