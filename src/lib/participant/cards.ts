import { dbQuery } from "@/lib/db/pool";
import type { PublicEvent } from "@/lib/events/public-event";
import type { CardStatus, LanguageCode } from "@/types/pramaan";

/** A badge as its owner sees it. The organiser's notes and scores are left out. */
export interface ParticipantCard {
  cardId: string;
  status: CardStatus;
  languageCode: LanguageCode;
  fullNameEn: string;
  fullNameNative: string;
  fields: Record<string, string>;
  event: PublicEvent;
}

const MAX_CARDS = 100;

/** Newest first. */
export async function listCards(participantId: string): Promise<ParticipantCard[]> {
  const { rows } = await dbQuery<ParticipantCard>(
    `SELECT c.id AS "cardId", c.status, c.language_code AS "languageCode",
            c.full_name_en AS "fullNameEn", c.full_name_native AS "fullNameNative", c.fields,
            json_build_object(
              'id', e.id, 'name', e.name, 'themeConfig', e.theme_config, 'logoUrl', e.logo_url,
              'hashtag', e.hashtag, 'socialHandles', e.social_handles, 'issuerName', o.name
            ) AS event
     FROM cards c
     INNER JOIN events e ON e.id = c.event_id
     INNER JOIN organisers o ON o.id = e.organiser_id
     WHERE c.participant_id = $1
     ORDER BY c.created_at DESC, c.id
     LIMIT ${MAX_CARDS}`,
    [participantId]
  );
  return rows;
}

/** True when the badge is saved in this account. */
export async function ownsCard(cardId: string, participantId: string): Promise<boolean> {
  const { rows } = await dbQuery("SELECT 1 FROM cards WHERE id = $1 AND participant_id = $2", [cardId, participantId]);
  return rows.length > 0;
}

/** Saves a badge to an account. One statement, so two people can't both get it. */
export async function claimCard(cardId: string, participantId: string): Promise<"saved" | "taken" | "missing"> {
  const { rows } = await dbQuery(
    `UPDATE cards SET participant_id = $2
     WHERE id = $1 AND (participant_id IS NULL OR participant_id = $2)
     RETURNING id`,
    [cardId, participantId]
  );
  if (rows[0]) return "saved";
  const existing = await dbQuery("SELECT 1 FROM cards WHERE id = $1", [cardId]);
  return existing.rows[0] ? "taken" : "missing";
}
