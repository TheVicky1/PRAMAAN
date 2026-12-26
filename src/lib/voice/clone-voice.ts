import { dbQuery } from "@/lib/db/pool";
import { createVoice, deleteVoice } from "@/lib/sarvam/voices";
import type { CardStatus } from "@/types/pramaan";

export const CONSENT_REQUIRED_MESSAGE =
  'Voice cloning needs the card holder\'s explicit consent. Send consent="true" only after the holder has agreed.';

/** Consent must be the literal string "true". Nothing else counts. */
export function hasExplicitConsent(value: unknown): boolean {
  return value === "true";
}

export type CloneFailure =
  | "CARD_NOT_FOUND"
  | "CARD_REVOKED"
  | "CARD_NOT_ELIGIBLE"
  | "SAVE_FAILED";

/** Only cards in these states may take a cloned voice. */
export const CLONEABLE_STATUSES: readonly CardStatus[] = ["valid", "pending"];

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

interface CardNowRow {
  status: CardStatus;
  cloned_voice_id: string | null;
}

// Sets the new voice id and returns the id it replaced, in one statement. The
// row lock makes overlapping requests for one card run one after the other,
// so each one sees the voice the previous one stored and can delete it.
const SWAP_VOICE_SQL = `UPDATE cards c SET cloned_voice_id = $1
   FROM (SELECT id, cloned_voice_id AS previous FROM cards
         WHERE id = $2 AND status IN ('valid', 'pending') FOR UPDATE) old
   WHERE c.id = old.id
   RETURNING old.previous`;

/** Throws the refusal for a card that is missing or in the wrong state. */
function assertCloneable(card: { status: CardStatus } | undefined): void {
  if (!card) {
    throw new VoiceCloneError("CARD_NOT_FOUND", "Card not found");
  }
  if (card.status === "revoked") {
    throw new VoiceCloneError("CARD_REVOKED", "This card is revoked. A voice cannot be added to it.");
  }
  if (!CLONEABLE_STATUSES.includes(card.status)) {
    throw new VoiceCloneError(
      "CARD_NOT_ELIGIBLE",
      `This card is ${card.status}. A voice can be added only to a valid or pending card.`
    );
  }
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
    `SELECT id, status, language_code FROM cards WHERE id = $1`,
    [input.cardId]
  );
  const card = found.rows[0];
  assertCloneable(card);

  const voice = await deps.create({
    sample: input.sample,
    fileName: input.fileName,
    name: voiceNameForCard(card.id),
    language: card.language_code,
  });

  // Reads the card again after a swap that did not clearly succeed.
  const reread = async (): Promise<CardNowRow | undefined | "unknown"> => {
    try {
      const now = await deps.query<CardNowRow>(
        `SELECT status, cloned_voice_id FROM cards WHERE id = $1`,
        [card.id]
      );
      return now.rows[0];
    } catch {
      return "unknown";
    }
  };
  const discardNewVoice = async (): Promise<void> => {
    try {
      await deps.remove(voice.voiceId);
    } catch {
      console.error("voice-clone: cleanup failed, voice left at Sarvam", voice.voiceId);
    }
  };
  const saveFailed = () =>
    new VoiceCloneError("SAVE_FAILED", "The voice could not be saved on the card. Try again.");

  let previousVoiceId: string | null = null;
  let swapped: { rowCount: number | null; rows: Array<{ previous: string | null }> } | null = null;
  try {
    swapped = await deps.query<{ previous: string | null }>(SWAP_VOICE_SQL, [
      voice.voiceId,
      card.id,
    ]);
  } catch {
    swapped = null;
  }

  if (swapped === null) {
    // The update threw. It may still have been committed (a lost reply), so
    // look before deleting: a card that points at the new voice keeps it.
    const now = await reread();
    if (now === "unknown" || now?.cloned_voice_id !== voice.voiceId) {
      await discardNewVoice();
      throw saveFailed();
    }
  } else if ((swapped.rowCount ?? 0) === 0) {
    // No row matched: the card was deleted or changed state after the first
    // read. Say which, not a plain server error.
    await discardNewVoice();
    const now = await reread();
    if (now !== "unknown") assertCloneable(now);
    throw saveFailed();
  } else {
    previousVoiceId = swapped.rows[0]?.previous ?? null;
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
