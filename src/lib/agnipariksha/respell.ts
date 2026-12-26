import { createHmac, timingSafeEqual } from "node:crypto";
import { getAuthSecret } from "@/lib/auth/session";
import { dbQuery } from "@/lib/db/pool";
import { chatComplete, synthesizeSpeech } from "@/lib/sarvam";
import { LANGUAGE_BY_CODE, type LanguageCode } from "@/types/pramaan";
import { spokenSentence } from "./runner";

export const MAX_SUGGESTIONS = 3;
/** Longest spelling we offer. The routes refuse anything longer. */
export const MAX_RESPELLING_CHARS = 200;

/**
 * One question per kind of change. Asked for "other spellings" in general, 105B
 * mostly repeats the original (seen live for Tamil and Odia, 27 Dec 2026).
 */
const CHANGES = [
  "make one vowel longer or shorter",
  "change one consonant to a close sound, or double or undouble it",
  "split the name into its spoken parts with spaces or hyphens",
];

export interface RejectedName {
  expectedEn: string;
  expectedNative: string;
  languageCode: LanguageCode;
}

export interface Suggestion {
  respelling: string;
  audioBase64: string;
  /** Proof that we offered this respelling. Sent back when it is accepted. */
  offer: string;
}

const SCRIPT_LETTERS: Record<string, RegExp> = {
  Devanagari: /^[\p{Script=Devanagari}\s\u200c\u200d.-]+$/u,
  Tamil: /^[\p{Script=Tamil}\s\u200c\u200d.-]+$/u,
  Telugu: /^[\p{Script=Telugu}\s\u200c\u200d.-]+$/u,
  Kannada: /^[\p{Script=Kannada}\s\u200c\u200d.-]+$/u,
  Malayalam: /^[\p{Script=Malayalam}\s\u200c\u200d.-]+$/u,
  Bengali: /^[\p{Script=Bengali}\s\u200c\u200d.-]+$/u,
  Gujarati: /^[\p{Script=Gujarati}\s\u200c\u200d.-]+$/u,
  Gurmukhi: /^[\p{Script=Gurmukhi}\s\u200c\u200d.-]+$/u,
  Odia: /^[\p{Script=Oriya}\s\u200c\u200d.-]+$/u,
};

function soundLength(text: string): number {
  return text.normalize("NFC").replace(/[\s\u200c\u200d.-]/g, "").length;
}

/** Keeps only usable respellings: right script, sensible length, not tried before. */
export function parseRespellings(raw: string, name: RejectedName, tried: string[]): string[] {
  const list = raw.match(/\[[\s\S]*?\]/);
  let values: unknown;
  try {
    values = JSON.parse(list?.[0] ?? "[]");
  } catch {
    return [];
  }
  if (!Array.isArray(values)) return [];
  const letters = SCRIPT_LETTERS[LANGUAGE_BY_CODE[name.languageCode].scriptName];
  const kept: string[] = [];
  for (const value of values) {
    if (typeof value !== "string") continue;
    const text = value.normalize("NFC").trim().replace(/\s+/g, " ");
    // Compared as written, not with sameName: a space or hyphen changes the sound.
    const seen = [name.expectedNative.normalize("NFC").trim(), ...tried, ...kept].includes(text);
    if (seen || text.length > MAX_RESPELLING_CHARS || !letters.test(text)) continue;
    // A vowel sign with no letter before it is a broken split ("कार-थ-िक").
    if (/(^|[\s.-])\p{M}/u.test(text)) continue;
    // Much shorter means a dropped surname, much longer means extra words.
    const size = soundLength(text) / soundLength(name.expectedNative);
    if (size < 0.75 || size > 1.5) continue;
    kept.push(text);
  }
  return kept;
}

/** Takes one from each list in turn, so the owner hears different kinds of change. */
export function mergeRespellings(lists: string[][]): string[] {
  const longest = Math.max(0, ...lists.map((list) => list.length));
  const mixed = Array.from({ length: longest }, (_, i) => lists.flatMap((list) => list.slice(i, i + 1)));
  return [...new Set(mixed.flat())].slice(0, MAX_SUGGESTIONS);
}

function signOffer(resultId: string, respelling: string): string {
  return createHmac("sha256", getAuthSecret())
    .update(`agnipariksha-respelling:${resultId.toLowerCase()}:${respelling}`)
    .digest("base64url");
}

/**
 * An accepted fix changes how PRAMAAN says this name for everyone, so only
 * respellings we suggested can be saved, never free text.
 */
export function isOurOffer(resultId: string, respelling: string, offer: string): boolean {
  const given = Buffer.from(offer, "utf8");
  const expected = Buffer.from(signOffer(resultId, respelling), "utf8");
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/** The name behind a clip its owner rejected and has not fixed yet. */
export async function loadRejectedName(
  volunteerId: string,
  resultId: string
): Promise<RejectedName | null> {
  const { rows } = await dbQuery<{
    expected_en: string;
    expected_native: string;
    native_language: LanguageCode;
  }>(
    `SELECT i.expected_en, i.expected_native, v.native_language
     FROM agnipariksha_results r
     JOIN agnipariksha_items i ON i.id = r.item_id
     JOIN agnipariksha_volunteers v ON v.id = i.volunteer_id
     WHERE r.id = $1 AND v.id = $2 AND r.step = 'say'
       AND r.owner_passed = false AND NOT r.respelling_accepted`,
    [resultId, volunteerId]
  );
  const row = rows[0];
  return row
    ? {
        expectedEn: row.expected_en,
        expectedNative: row.expected_native,
        languageCode: row.native_language,
      }
    : null;
}

async function askForRespellings(name: RejectedName, tried: string[]): Promise<string[]> {
  const language = LANGUAGE_BY_CODE[name.languageCode];
  const replies = await Promise.allSettled(
    CHANGES.map((change) =>
      chatComplete({
        messages: [
          {
            role: "system",
            content: [
              `A ${language.englishName} text-to-speech voice says a name wrongly.`,
              `Write 4 spellings of the name in ${language.scriptName} script that sound almost the same.`,
              `Write every word of the name each time, only in ${language.scriptName} letters.`,
              `In each one, ${change}. Never repeat "written" or anything in "alreadyTried".`,
              "Reply with a JSON array of strings only.",
            ].join(" "),
          },
          {
            role: "user",
            content: JSON.stringify({
              english: name.expectedEn,
              written: name.expectedNative,
              alreadyTried: tried,
            }),
          },
        ],
        temperature: 0.7,
        maxTokens: 400,
      })
    )
  );
  const answered = replies.flatMap((r) => (r.status === "fulfilled" ? [r.value] : []));
  if (answered.length === 0) throw (replies[0] as PromiseRejectedResult).reason;
  return mergeRespellings(answered.map((raw) => parseRespellings(raw, name, tried)));
}

/** Asks 105B for other spellings and speaks each one, so the owner can choose by ear. */
export async function suggestRespellings(
  resultId: string,
  name: RejectedName,
  tried: string[]
): Promise<Suggestion[]> {
  let respellings = await askForRespellings(name, tried);
  // Sometimes every reply is the original name again. A second try usually helps.
  if (respellings.length === 0) respellings = await askForRespellings(name, tried);

  const spoken = await Promise.allSettled(
    respellings.map(async (respelling) => ({
      respelling,
      audioBase64: (
        await synthesizeSpeech({
          text: spokenSentence(respelling, name.languageCode),
          languageCode: name.languageCode,
        })
      ).audioBase64,
      offer: signOffer(resultId, respelling),
    }))
  );
  return spoken.flatMap((result) => (result.status === "fulfilled" ? [result.value] : []));
}

/**
 * Saves the accepted fix for PRAMAAN's read-back. One statement, so the result
 * and the fix cannot disagree. `owner_passed` stays false: the original clip
 * was still wrong.
 */
export async function acceptRespelling(
  volunteerId: string,
  resultId: string,
  respelling: string
): Promise<boolean> {
  const saved = await dbQuery(
    `WITH fixed AS (
       UPDATE agnipariksha_results r
       SET suggested_respelling = $3, respelling_accepted = true
       FROM agnipariksha_items i
       JOIN agnipariksha_volunteers v ON v.id = i.volunteer_id
       WHERE r.id = $1 AND i.id = r.item_id AND v.id = $2 AND r.step = 'say'
         AND r.owner_passed = false AND NOT r.respelling_accepted
       RETURNING r.id, i.expected_en, v.native_language
     )
     INSERT INTO pronunciation_fixes
       (original_name, language_code, accepted_respelling, source_result_id)
     SELECT expected_en, native_language, $3, id FROM fixed`,
    [resultId, volunteerId, respelling]
  );
  if (saved.rowCount === 1) return true;
  // The first reply may have been lost. Choosing the same spelling again is fine.
  const same = await dbQuery(
    `SELECT 1 FROM agnipariksha_results r
     JOIN agnipariksha_items i ON i.id = r.item_id
     WHERE r.id = $1 AND i.volunteer_id = $2 AND r.step = 'say'
       AND r.respelling_accepted AND r.suggested_respelling = $3`,
    [resultId, volunteerId, respelling]
  );
  return same.rowCount === 1;
}
