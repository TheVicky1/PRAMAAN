import { dbQuery } from "@/lib/db/pool";
import { checkRateLimit } from "@/lib/intake/guards";
import { lookupFixes, spokenName, type CardDraft } from "@/lib/intake/voice-pipeline";
import { synthesizeSpeech } from "@/lib/sarvam";
import { speakWithClonedVoice } from "@/lib/sarvam/voices";

/** The page is public and every new sound spends credits. */
export const NEW_AUDIO_PER_DAY = 1000;
const DAY_MS = 24 * 60 * 60_000;
/** Usually about 4 seconds. Past this the visitor hears Bulbul instead. */
const CLONE_TIMEOUT_MS = 10_000;
/** A name is roughly 100 KB of WAV. */
const MAX_KEPT = 200;

const kept = new Map<string, Promise<Buffer>>();

/** For tests. */
export function clearNameAudioCache(): void {
  kept.clear();
}

export class NameAudioLimitError extends Error {
  constructor(readonly retryAfterSeconds: number) {
    super("Daily limit for new name audio reached");
  }
}

export interface NameAudioCard extends Omit<CardDraft, "fields"> {
  cardId: string;
  clonedVoiceId: string | null;
}

/** The holder's name as WAV, in their own voice if they agreed to a clone. */
export async function nameAudio(card: NameAudioCard): Promise<Buffer> {
  const { languageCode, clonedVoiceId } = card;
  const text = spokenName(card.fullNameEn, card.fullNameNative, await lookupFixes(card, { dbQuery }));
  const key = JSON.stringify([card.cardId, languageCode, clonedVoiceId, text]);
  const existing = kept.get(key);
  if (existing) return existing;

  const limit = checkRateLimit("name-audio-all", NEW_AUDIO_PER_DAY, DAY_MS);
  if (!limit.ok) throw new NameAudioLimitError(limit.retryAfterSeconds);

  // The promise is kept, not the result, so people who scan together share one call.
  const making = (async () => {
    if (clonedVoiceId) {
      try {
        const own = await speakWithClonedVoice(
          { voiceId: clonedVoiceId, text, languageCode },
          { timeoutMs: CLONE_TIMEOUT_MS, retries: 0 }
        );
        return Buffer.from(own.audioBase64, "base64");
      } catch {
        // A stand-in is not kept, so the next visitor can get the real voice.
        kept.delete(key);
      }
    }
    return Buffer.from((await synthesizeSpeech({ text, languageCode })).audioBase64, "base64");
  })();
  if (kept.size >= MAX_KEPT) kept.delete(kept.keys().next().value!);
  kept.set(key, making);
  making.catch(() => kept.delete(key));
  return making;
}
