import { dbQuery } from "@/lib/db/pool";
import { checkRateLimit, giveBackRateLimit } from "@/lib/intake/guards";
import { lookupFixes, spokenName, type CardDraft } from "@/lib/intake/voice-pipeline";
import { synthesizeSpeech } from "@/lib/sarvam";

/** The page is public and every new sound spends credits. */
export const NEW_AUDIO_PER_DAY = 1000;
const NEW_AUDIO_PER_MINUTE = 60;
const DAY_MS = 24 * 60 * 60_000;
const DAY_KEY = "name-audio-all";
/** A short name is about 42 KB of WAV. */
export const MAX_KEPT = 1000;
/** After a failure, wait this long before asking Sarvam for the same name. */
const RETRY_AFTER_MS = 10_000;

const kept = new Map<string, Promise<Buffer>>();

/** For tests. */
export function clearNameAudioCache(): void {
  kept.clear();
}

export class NameAudioLimitError extends Error {
  constructor(readonly retryAfterSeconds: number) {
    super("Limit for new name audio reached");
  }
}

/**
 * The holder's name as WAV, spoken by Bulbul.
 *
 * `cards.cloned_voice_id` is not used: /api/voice-clone does not check who is
 * calling, so anyone with a card id could change the voice played here.
 */
export async function nameAudio(card: Omit<CardDraft, "fields">, address: string): Promise<Buffer> {
  const { languageCode } = card;
  const text = spokenName(card.fullNameEn, card.fullNameNative, await lookupFixes(card, { dbQuery }));
  const key = JSON.stringify([languageCode, text]);
  const existing = kept.get(key);
  if (existing) {
    // Moved to the end, so the sound played longest ago is dropped first.
    kept.delete(key);
    kept.set(key, existing);
    return existing;
  }

  for (const [name, count, windowMs] of [
    [`name-audio:${address}`, NEW_AUDIO_PER_MINUTE, 60_000],
    [DAY_KEY, NEW_AUDIO_PER_DAY, DAY_MS],
  ] as const) {
    const limit = checkRateLimit(name, count, windowMs);
    if (!limit.ok) throw new NameAudioLimitError(limit.retryAfterSeconds);
  }

  // The promise is kept, not the result, so people who scan together share one call.
  const making = synthesizeSpeech({ text, languageCode }).then((sound) => Buffer.from(sound.audioBase64, "base64"));
  if (kept.size >= MAX_KEPT) kept.delete(kept.keys().next().value!);
  kept.set(key, making);
  making.catch(() => {
    giveBackRateLimit(DAY_KEY);
    setTimeout(() => {
      if (kept.get(key) === making) kept.delete(key);
    }, RETRY_AFTER_MS).unref();
  });
  return making;
}
