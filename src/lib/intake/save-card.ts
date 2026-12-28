import type { dbQuery } from "@/lib/db/pool";
import type { CardStatus, ConfirmCardResponse } from "@/types/pramaan";
import { decideStatus } from "./doc-fields";
import { changedFields, type DraftPayload } from "./draft-token";

interface SavedRow {
  status: CardStatus;
  full_name_en: string;
  full_name_native: string;
  fields: Record<string, string>;
}

/**
 * The only place an intake card is written. A card is never changed once it is
 * in the queue, or an organiser could approve something they had not read.
 * Saving the same draft again returns the card that is already there, and
 * `sentEarlier` says when that card has other details than these.
 */
export async function saveCard(
  card: Omit<DraftPayload, "source">,
  db: typeof dbQuery
): Promise<Omit<ConfirmCardResponse, "claimToken">> {
  const { cardId, eventId, draft, flagReasons } = card;
  const inserted = await db<{ status: CardStatus }>(
    `INSERT INTO cards (id, event_id, status, language_code, full_name_en, full_name_native, fields, prism_confidence, flag_reasons)
     VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8, $9::jsonb)
     ON CONFLICT (id) DO NOTHING
     RETURNING status`,
    [
      cardId,
      eventId,
      decideStatus(flagReasons),
      draft.languageCode,
      draft.fullNameEn,
      draft.fullNameNative,
      JSON.stringify(draft.fields),
      card.prismConfidence,
      JSON.stringify(flagReasons),
    ]
  );
  if (inserted.rows[0]) return { cardId, status: inserted.rows[0].status, sentEarlier: false };
  const existing = await db<SavedRow>(
    "SELECT status, full_name_en, full_name_native, fields FROM cards WHERE id = $1",
    [cardId]
  );
  const saved = existing.rows[0];
  const same =
    saved.full_name_en === draft.fullNameEn &&
    saved.full_name_native === draft.fullNameNative &&
    changedFields({ ...draft, fields: saved.fields }, draft).length === 0;
  return { cardId, status: saved.status, sentEarlier: !same };
}
