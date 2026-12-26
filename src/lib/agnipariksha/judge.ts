import { dbQuery } from "@/lib/db/pool";
import type { AgniparikshaItemType, LanguageCode } from "@/types/pramaan";

export interface JudgeItem {
  resultId: string;
  itemType: AgniparikshaItemType;
  expectedEn: string;
  expectedNative: string;
  ownerPassed: boolean | null;
  acceptedRespelling: string | null;
}

export interface JudgeSession {
  languageCode: LanguageCode;
  items: JudgeItem[];
  /** Names whose clip has not been made yet. */
  waiting: number;
}

interface SessionRow {
  native_language: LanguageCode;
  item_type: AgniparikshaItemType;
  expected_en: string;
  expected_native: string;
  result_id: string | null;
  owner_passed: boolean | null;
  suggested_respelling: string | null;
  respelling_accepted: boolean | null;
}

/** Everything one volunteer's private page needs. Null for an unknown volunteer. */
export async function loadJudgeSession(volunteerId: string): Promise<JudgeSession | null> {
  const { rows } = await dbQuery<SessionRow>(
    `SELECT v.native_language, i.item_type, i.expected_en, i.expected_native,
            r.id AS result_id, r.owner_passed, r.suggested_respelling, r.respelling_accepted
     FROM agnipariksha_items i
     JOIN agnipariksha_volunteers v ON v.id = i.volunteer_id
     LEFT JOIN agnipariksha_results r ON r.item_id = i.id AND r.step = 'say'
     WHERE i.volunteer_id = $1
     ORDER BY array_position(
       ARRAY['own_name','surname','parent_name','hometown','college','address'], i.item_type), i.id`,
    [volunteerId]
  );
  if (rows.length === 0) return null;
  const items = rows.flatMap((row) =>
    row.result_id
      ? [
          {
            resultId: row.result_id,
            itemType: row.item_type,
            expectedEn: row.expected_en,
            expectedNative: row.expected_native,
            ownerPassed: row.owner_passed,
            acceptedRespelling: row.respelling_accepted ? row.suggested_respelling : null,
          },
        ]
      : []
  );
  return { languageCode: rows[0].native_language, items, waiting: rows.length - items.length };
}

/** The clip the automatic check heard. Only its owner can fetch it here. */
export async function loadClip(
  volunteerId: string,
  resultId: string
): Promise<{ data: Buffer; mime: string } | null> {
  const { rows } = await dbQuery<{ audio_data: Buffer; audio_mime: string }>(
    `SELECT r.audio_data, r.audio_mime
     FROM agnipariksha_results r JOIN agnipariksha_items i ON i.id = r.item_id
     WHERE r.id = $1 AND i.volunteer_id = $2 AND r.step = 'say' AND r.audio_data IS NOT NULL`,
    [resultId, volunteerId]
  );
  return rows[0] ? { data: rows[0].audio_data, mime: rows[0].audio_mime } : null;
}

/** An answer can be changed until a fix is accepted. Returns false if nothing matched. */
export async function saveVerdict(
  volunteerId: string,
  resultId: string,
  passed: boolean
): Promise<boolean> {
  const updated = await dbQuery(
    `UPDATE agnipariksha_results r SET owner_passed = $3
     FROM agnipariksha_items i
     WHERE r.id = $1 AND i.id = r.item_id AND i.volunteer_id = $2
       AND r.step = 'say' AND NOT r.respelling_accepted`,
    [resultId, volunteerId, passed]
  );
  return updated.rowCount === 1;
}
