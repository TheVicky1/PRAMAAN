import { dbQuery } from "@/lib/db/pool";
import { isValidUuid } from "@/lib/safety/gov-id-guard";
import type { CardStatus, LanguageCode, PublicVerifyResponse } from "@/types/pramaan";

interface VerifyRow {
  card_id: string;
  status: CardStatus;
  event_name: string;
  issuer_name: string;
  issued_at: string | null;
  language_code: LanguageCode;
  full_name_en: string;
  full_name_native: string;
  fields: Record<string, string>;
  field_order: string[] | null;
  voice_clip_url: string | null;
}

function inBadgeOrder(fields: Record<string, string>, order: string[]): Record<string, string> {
  const place = (field: string) => {
    const at = order.findIndex((wanted) => typeof wanted === "string" && wanted.toLowerCase() === field.toLowerCase());
    return at < 0 ? order.length : at;
  };
  return Object.fromEntries(Object.entries(fields).sort(([a], [b]) => place(a) - place(b)));
}

/** The live record behind a QR code, or null. Shared by the page and the API. */
export async function loadVerifyCard(cardId: string): Promise<PublicVerifyResponse | null> {
  if (!isValidUuid(cardId)) return null;
  const { rows } = await dbQuery<VerifyRow>(
    `SELECT c.id AS card_id,
            c.status,
            e.name AS event_name,
            o.name AS issuer_name,
            c.approved_at AS issued_at,
            c.language_code,
            c.full_name_en,
            c.full_name_native,
            c.fields,
            e.theme_config->'fields' AS field_order,
            c.voice_clip_url
     FROM cards c
     INNER JOIN events e ON e.id = c.event_id
     INNER JOIN organisers o ON o.id = e.organiser_id
     WHERE c.id = $1
     LIMIT 1`,
    [cardId]
  );
  const row = rows[0];
  if (!row) return null;
  return {
    cardId: row.card_id,
    status: row.status,
    eventName: row.event_name,
    issuerName: row.issuer_name,
    issuedAt: row.issued_at,
    languageCode: row.language_code,
    fullNameEn: row.full_name_en,
    fullNameNative: row.full_name_native,
    // In the order of the badge. Names stay in, because other readers of this record use them.
    fields: inBadgeOrder(row.fields ?? {}, Array.isArray(row.field_order) ? row.field_order : []),
    audioUrl: row.status === "valid" ? (row.voice_clip_url ?? `/api/verify/${row.card_id}/audio`) : null,
  };
}

/** For the "get yours" link. Kept out of the public record above, which never needed it. */
export async function eventOfCard(cardId: string): Promise<string | null> {
  if (!isValidUuid(cardId)) return null;
  const { rows } = await dbQuery<{ event_id: string }>("SELECT event_id FROM cards WHERE id = $1 LIMIT 1", [cardId]);
  return rows[0]?.event_id ?? null;
}
