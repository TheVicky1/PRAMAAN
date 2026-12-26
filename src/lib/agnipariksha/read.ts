import { dbQuery } from "@/lib/db/pool";
import { extractDocument } from "@/lib/sarvam";
import type { AgniparikshaItemType, LanguageCode } from "@/types/pramaan";
import { sameName } from "./match";
import { saveResult } from "./runner";

interface LetterItemRow {
  id: string;
  native_language: LanguageCode;
  item_type: AgniparikshaItemType;
  expected_native: string;
  done: boolean;
}

export interface LetterField {
  itemId: string;
  /** Asked for by this name. The letter prints it through letterLabel. */
  field: string;
  expectedNative: string;
  done: boolean;
}

/** Labels for one volunteer's letter: own_name, parent_name, parent_name_2. */
export function letterFields(
  rows: Array<Pick<LetterItemRow, "id" | "item_type" | "expected_native" | "done">>
): LetterField[] {
  const seen = new Map<string, number>();
  return rows.map((row) => {
    const count = (seen.get(row.item_type) ?? 0) + 1;
    seen.set(row.item_type, count);
    return {
      itemId: row.id,
      field: count === 1 ? row.item_type : `${row.item_type}_${count}`,
      expectedNative: row.expected_native,
      done: row.done,
    };
  });
}

/** "parent_name_2" is printed as "Parent name 2". */
export function letterLabel(field: string): string {
  const text = field.replaceAll("_", " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** The letter page and the check below must use the same order and labels. */
export async function loadLetter(
  volunteerId: string
): Promise<{ languageCode: LanguageCode; fields: LetterField[] } | null> {
  const { rows } = await dbQuery<LetterItemRow>(
    `SELECT i.id, v.native_language, i.item_type, i.expected_native,
            EXISTS (SELECT 1 FROM agnipariksha_results r
                    WHERE r.item_id = i.id AND r.step = 'read') AS done
     FROM agnipariksha_items i
     JOIN agnipariksha_volunteers v ON v.id = i.volunteer_id
     WHERE i.volunteer_id = $1
     ORDER BY i.item_type, i.id`,
    [volunteerId]
  );
  if (rows.length === 0) return null;
  return { languageCode: rows[0].native_language, fields: letterFields(rows) };
}

export type ReadOutcome =
  | { status: "recorded"; recorded: number; autoPassed: number }
  /** Nothing saved. The photo may be cropped or blurred. */
  | { status: "unreadable"; missing: string[] };

/**
 * Checks a photo of the printed letter with one Document AI job.
 * A name Document AI did not return is only counted as a failure when the
 * volunteer has confirmed the whole letter is visible (`acceptMissing`).
 * The photo is never stored by us.
 */
export async function readLetter(
  letter: { languageCode: LanguageCode; fields: LetterField[] },
  photo: { buffer: Buffer; mimeType: string },
  acceptMissing: boolean
): Promise<ReadOutcome> {
  const { fields } = await extractDocument({
    fileBuffer: photo.buffer,
    filename: photo.mimeType === "image/png" ? "letter.png" : "letter.jpg",
    mimeType: photo.mimeType,
    languageCode: letter.languageCode,
    fieldNames: letter.fields.map((f) => f.field),
  });

  const pending = letter.fields.filter((f) => !f.done);
  const missing = pending.filter((f) => !fields[f.field]).map((f) => f.field);
  const nothingRead = letter.fields.every((f) => !fields[f.field]);
  if (nothingRead || (missing.length > 0 && !acceptMissing)) {
    return { status: "unreadable", missing };
  }

  let recorded = 0;
  let autoPassed = 0;
  for (const f of pending) {
    const modelOutput = fields[f.field] ?? "";
    const passed = sameName(modelOutput, f.expectedNative);
    if (await saveResult(f.itemId, "read", { modelOutput, autoPassed: passed })) {
      recorded += 1;
      if (passed) autoPassed += 1;
    }
  }
  return { status: "recorded", recorded, autoPassed };
}
