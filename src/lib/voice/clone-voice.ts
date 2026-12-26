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
  cloned_voice_id: string | null;
}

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
    `SELECT id, status, language_code, cloned_voice_id FROM cards WHERE id = $1`,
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
  try {
    const updated = await deps.query(
      `UPDATE cards SET cloned_voice_id = $1 WHERE id = $2 AND status <> 'revoked' RETURNING id`,
      [voice.voiceId, card.id]
    );
    saved = (updated.rowCount ?? 0) > 0;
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

  if (card.cloned_voice_id && card.cloned_voice_id !== voice.voiceId) {
    // The card had an older voice. Free its slot; a failure here is not fatal.
    await deps.remove(card.cloned_voice_id).catch(() => undefined);
  }

  return { cardId: card.id };
}
