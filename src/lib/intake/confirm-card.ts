import { dbQuery } from "@/lib/db/pool";
import { LANGUAGE_BY_CODE, type CardStatus, type ConfirmCardResponse } from "@/types/pramaan";
import { decideStatus } from "./doc-fields";
import type { SignedDraft } from "./draft-token";
import { eventFieldNames, loadEvent, type CardDraft } from "./voice-pipeline";

/** What the organiser should look at before approving. */
function flagReasonsFor(draft: CardDraft, requiredFields: string[]): string[] {
  const reasons = eventFieldNames(requiredFields)
    .filter((field) => !draft.fields[field])
    .map((field) => `Missing required field: ${field}`);
  // The voice routes fall back to the English spelling when they can't write the name.
  if (!draft.fullNameNative || /\p{Script=Latin}/u.test(draft.fullNameNative)) {
    reasons.push(`The name could not be written in ${LANGUAGE_BY_CODE[draft.languageCode].englishName} script`);
  }
  return reasons;
}

/** Saves a signed voice draft. A second call with the same draft changes nothing. */
export async function confirmCard({
  cardId,
  eventId,
  draft,
}: SignedDraft): Promise<ConfirmCardResponse & { created: boolean }> {
  const event = await loadEvent(eventId, { dbQuery });
  const flagReasons = flagReasonsFor(draft, event.requiredFields);
  const inserted = await dbQuery<{ status: CardStatus }>(
    `INSERT INTO cards (id, event_id, status, language_code, full_name_en, full_name_native, fields, flag_reasons)
     VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8::jsonb)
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
      JSON.stringify(flagReasons),
    ]
  );
  if (inserted.rows[0]) return { cardId, status: inserted.rows[0].status, created: true };
  const existing = await dbQuery<{ status: CardStatus }>("SELECT status FROM cards WHERE id = $1", [cardId]);
  return { cardId, status: existing.rows[0].status, created: false };
}
