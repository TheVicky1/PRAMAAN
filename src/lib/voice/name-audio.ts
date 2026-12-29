import { dbQuery } from "@/lib/db/pool";
import { checkRateLimit, giveBackRateLimit } from "@/lib/intake/guards";
import { lookupFixes, spokenName, type CardDraft } from "@/lib/intake/voice-pipeline";
import { synthesizeSpeech } from "@/lib/sarvam";
import type { LanguageCode } from "@/types/pramaan";

/** The page is public and every new sound spends credits. */
export const NEW_AUDIO_PER_DAY = 1000;
const NEW_AUDIO_PER_MINUTE = 60;
const DAY_MS = 24 * 60 * 60_000;
/** A short name is about 42 KB of WAV. */
export const MAX_KEPT = 1000;
/** After a failure, wait this long before asking Sarvam for the same name. */
const RETRY_AFTER_MS = 10_000;

export class NameAudioLimitError extends Error {
  constructor(readonly retryAfterSeconds: number) {
    super("Limit for new name audio reached");
  }
}

/**
 * Makes short sounds once and keeps them. Only new sounds count towards the
 * limits. Each feature has its own, so a busy one can't stop another.
 */
export function soundKeeper({ name, perDay, perAddress = perDay, maxKept }: { name: string; perDay: number; perAddress?: number; maxKept: number }) {
  const kept = new Map<string, Promise<Buffer>>();
  const dayKey = `${name}-all`;
  return {
    clear: () => kept.clear(),
    async get({ text, languageCode }: { text: string; languageCode: LanguageCode }, address: string): Promise<Buffer> {
      const key = JSON.stringify([languageCode, text]);
      const existing = kept.get(key);
      if (existing) {
        // Moved to the end, so the sound played longest ago is dropped first.
        kept.delete(key);
        kept.set(key, existing);
        return existing;
      }

      const addressDayKey = `${dayKey}:${address}`;
      for (const [limitKey, count, windowMs] of [
        [`${name}:${address}`, NEW_AUDIO_PER_MINUTE, 60_000],
        // Before the shared one, so a stopped address uses up nothing.
        [addressDayKey, perAddress, DAY_MS],
        [dayKey, perDay, DAY_MS],
      ] as const) {
        const limit = checkRateLimit(limitKey, count, windowMs);
        if (!limit.ok) throw new NameAudioLimitError(limit.retryAfterSeconds);
      }

      // The promise is kept, not the result, so people who scan together share one call.
      const making = synthesizeSpeech({ text, languageCode }).then((sound) => Buffer.from(sound.audioBase64, "base64"));
      if (kept.size >= maxKept) kept.delete(kept.keys().next().value!);
      kept.set(key, making);
      making.catch(() => {
        giveBackRateLimit(dayKey);
        giveBackRateLimit(addressDayKey);
        setTimeout(() => {
          if (kept.get(key) === making) kept.delete(key);
        }, RETRY_AFTER_MS).unref();
      });
      return making;
    },
  };
}

const names = soundKeeper({ name: "name-audio", perDay: NEW_AUDIO_PER_DAY, maxKept: MAX_KEPT });

/** For tests. */
export const clearNameAudioCache = names.clear;

/**
 * The holder's name as WAV, spoken by Bulbul.
 *
 * `cards.cloned_voice_id` is not used: /api/voice-clone does not check who is
 * calling, so anyone with a card id could change the voice played here.
 */
export async function nameAudio(card: Omit<CardDraft, "fields">, address: string): Promise<Buffer> {
  const text = spokenName(card.fullNameEn, card.fullNameNative, await lookupFixes(card, { dbQuery }));
  return names.get({ text, languageCode: card.languageCode }, address);
}
