import { dbQuery } from "@/lib/db/pool";
import { createVoice, deleteVoice } from "@/lib/sarvam/voices";
import type { CardStatus } from "@/types/pramaan";

export const CONSENT_REQUIRED_MESSAGE =
  'Voice cloning needs the card holder\'s explicit consent. Send consent="true" only after the holder has agreed.';

/** Consent must be the literal string "true". Nothing else counts. */
export function hasExplicitConsent(value: unknown): boolean {
  return value === "true";
}

export type CloneFailure = "CARD_NOT_FOUND" | "CARD_REVOKED" | "SAVE_FAILED";

export class VoiceCloneError extends Error {
  readonly code: CloneFailure;

  constructor(code: CloneFailure, message: string) {
    super(message);
    this.name = "VoiceCloneError";
    this.code = code;
  }
}

export interface CloneDeps {
  query: typeof dbQuery;
  create: typeof createVoice;
  remove: typeof deleteVoice;
}

// Looked up at call time, so tests can replace the module exports.
const defaultDeps: CloneDeps = {
  query: (text, params) => dbQuery(text, params),
  create: (params, options) => createVoice(params, options),
  remove: (voiceId, options) => deleteVoice(voiceId, options),
};

interface CardVoiceRow {
  id: string;
  status: CardStatus;
  language_code: string;
}

// Sets the new voice id and returns the id it replaced, in one statement. The
// row lock makes overlapping requests for one card run one after the other,
// so each one sees the voice the previous one stored and can delete it.
const SWAP_VOICE_SQL = `UPDATE cards c SET cloned_voice_id = $1
   FROM (SELECT id, cloned_voice_id AS previous FROM cards
         WHERE id = $2 AND status <> 'revoked' FOR UPDATE) old
   WHERE c.id = old.id
   RETURNING old.previous`;

export function voiceNameForCard(cardId: string): string {
  return `pramaan-card-${cardId}`;
}

/**
 * Creates a saved voice for a card and stores its id on the card. The caller
 * must have checked consent first. If the id cannot be stored, the new voice
 * is deleted again so no voice is left without a card.
 */
export async function cloneVoiceForCard(
  input: { cardId: string; sample: Blob; fileName?: string },
  deps: CloneDeps = defaultDeps
): Promise<{ cardId: string }> {
  const found = await deps.query<CardVoiceRow>(
    `SELECT id, status, language_code FROM cards WHERE id = $1`,
    [input.cardId]
  );
  const card = found.rows[0];
  if (!card) {
    throw new VoiceCloneError("CARD_NOT_FOUND", "Card not found");
  }
  if (card.status === "revoked") {
    throw new VoiceCloneError("CARD_REVOKED", "This card is revoked. A voice cannot be added to it.");
  }

  const voice = await deps.create({
    sample: input.sample,
    fileName: input.fileName,
    name: voiceNameForCard(card.id),
    language: card.language_code,
  });

  let saved = false;
  let previousVoiceId: string | null = null;
  try {
    const updated = await deps.query<{ previous: string | null }>(SWAP_VOICE_SQL, [
      voice.voiceId,
      card.id,
    ]);
    saved = (updated.rowCount ?? 0) > 0;
    previousVoiceId = updated.rows[0]?.previous ?? null;
  } catch {
    saved = false;
  }

  if (!saved) {
    try {
      await deps.remove(voice.voiceId);
    } catch {
      console.error("voice-clone: cleanup failed, voice left at Sarvam", voice.voiceId);
    }
    throw new VoiceCloneError("SAVE_FAILED", "The voice could not be saved on the card. Try again.");
  }

  if (previousVoiceId && previousVoiceId !== voice.voiceId) {
    // The card had another voice, from an earlier or an overlapping request.
    // Free its slot. A failure here is logged and is not fatal.
    await deps.remove(previousVoiceId).catch(() => {
      console.error("voice-clone: old voice left at Sarvam", previousVoiceId);
    });
  }

  return { cardId: card.id };
}
