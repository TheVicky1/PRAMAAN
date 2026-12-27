import { createHmac } from "node:crypto";
import { getAuthSecret } from "@/lib/auth/session";
import { dbQuery } from "@/lib/db/pool";
import type { LanguageCode } from "@/types/pramaan";
import { REQUIRED_SLOT, VOLUNTEER_ITEMS, type ItemSlot } from "./items";

export interface Submission {
  /** Random, made once by the page. Sending it again means the same person. */
  key: string;
  languageCode: LanguageCode;
  consentPublishName: boolean;
  consentPublishAudio: boolean;
  items: { slot: ItemSlot; expectedEn: string; expectedNative: string; audio: Buffer; mime: string }[];
}

/** A UUID nobody can work out without the server's secret. */
function secretUuid(text: string): string {
  const bytes = createHmac("sha256", getAuthSecret()).update(`agnipariksha-submit:${text}`).digest().subarray(0, 16);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  return bytes.toString("hex").replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5");
}

/**
 * The id comes from the key, not from the client. Whoever knows an id could
 * otherwise ask for that person's private link.
 */
export const volunteerIdFor = (key: string) => secretUuid(key);

/**
 * Writes the volunteer and all items in one statement, so nobody is saved by
 * halves. The ids are fixed by the key: sending again replaces the answers and
 * never adds a second person. Once a test has run, the answers stay as they are,
 * and a permission can only be taken back.
 */
export async function saveSubmission({ key, languageCode, items, ...consent }: Submission): Promise<string> {
  const volunteerId = volunteerIdFor(key);
  const typeOf = new Map<ItemSlot, string>(VOLUNTEER_ITEMS.map((item) => [item.slot, item.itemType]));
  await dbQuery(
    `WITH tested AS (
       SELECT EXISTS (
         SELECT 1 FROM agnipariksha_results r
         JOIN agnipariksha_items i ON i.id = r.item_id WHERE i.volunteer_id = $1) AS yes
     ), volunteer AS (
       INSERT INTO agnipariksha_volunteers AS v
         (id, display_name, native_language, consent_publish_name, consent_publish_audio)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (id) DO UPDATE SET
         display_name = CASE WHEN (SELECT yes FROM tested) THEN v.display_name ELSE EXCLUDED.display_name END,
         native_language = CASE WHEN (SELECT yes FROM tested) THEN v.native_language ELSE EXCLUDED.native_language END,
         consent_publish_name = EXCLUDED.consent_publish_name
           AND (v.consent_publish_name OR NOT (SELECT yes FROM tested)),
         consent_publish_audio = EXCLUDED.consent_publish_audio
           AND (v.consent_publish_audio OR NOT (SELECT yes FROM tested))
       RETURNING id
     ), removed AS (
       DELETE FROM agnipariksha_items
       WHERE volunteer_id IN (SELECT id FROM volunteer) AND NOT (SELECT yes FROM tested) AND id <> ALL ($6::uuid[])
     )
     INSERT INTO agnipariksha_items
       (id, volunteer_id, item_type, expected_en, expected_native, audio_data, audio_mime)
     SELECT item.id, volunteer.id, item.type, item.en, item.native, item.audio, item.mime
     FROM volunteer, unnest($6::uuid[], $7::text[], $8::text[], $9::text[], $10::bytea[], $11::text[])
       AS item (id, type, en, native, audio, mime)
     WHERE NOT (SELECT yes FROM tested)
     ON CONFLICT (id) DO UPDATE SET
       expected_en = EXCLUDED.expected_en,
       expected_native = EXCLUDED.expected_native,
       audio_data = EXCLUDED.audio_data,
       audio_mime = EXCLUDED.audio_mime`,
    [
      volunteerId,
      items.find((item) => item.slot === REQUIRED_SLOT)!.expectedEn,
      languageCode,
      consent.consentPublishName,
      consent.consentPublishAudio,
      items.map((item) => secretUuid(`${volunteerId}:${item.slot}`)),
      items.map((item) => typeOf.get(item.slot)),
      items.map((item) => item.expectedEn),
      items.map((item) => item.expectedNative),
      items.map((item) => item.audio),
      items.map((item) => item.mime),
    ]
  );
  return volunteerId;
}
