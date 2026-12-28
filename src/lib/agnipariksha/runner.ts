import { dbQuery } from "@/lib/db/pool";
import { synthesizeSpeech, transcribeSpeech, transliterateName } from "@/lib/sarvam";
import { SarvamApiError } from "@/lib/sarvam/client";
import type { AgniparikshaStep, LanguageCode } from "@/types/pramaan";
import { containsName, sameName } from "./match";

/** Read is not here: it needs a photo from the volunteer (see read.ts). */
export type BatchStep = Exclude<AgniparikshaStep, "read">;

export const MAX_BATCH = 10;
const PARALLEL_ITEMS = 3;

interface ItemRow {
  id: string;
  native_language: LanguageCode;
  expected_en: string;
  expected_native: string;
  audio_data: Buffer | null;
  audio_mime: string | null;
}

export interface StepOutcome {
  modelOutput: string;
  autoPassed: boolean;
  roundTripOutput?: string;
  audio?: { data: Buffer; mime: string };
}

export interface BatchResult {
  step: BatchStep;
  recorded: number;
  autoPassed: number;
  /** Items with no row written. They stay pending for the next run. */
  failed: Array<{ itemId: string; error: string }>;
  /** Pass back as `after` to continue. Null when the list is finished. */
  nextCursor: string | null;
}

/** The call worked but gave us nothing to score, so no row is written. */
class NotScorable extends Error {}

/** "Name" in each language: Say speaks "Name: X." as PRAMAAN's read-back does. */
const NAME_WORD: Record<LanguageCode, string> = {
  "hi-IN": "नाम",
  "ta-IN": "பெயர்",
  "te-IN": "పేరు",
  "kn-IN": "ಹೆಸರು",
  "ml-IN": "പേര്",
  "bn-IN": "নাম",
  "mr-IN": "नाव",
  "gu-IN": "નામ",
  "pa-IN": "ਨਾਮ",
  "od-IN": "ନାମ",
};

export function spokenSentence(name: string, languageCode: LanguageCode): string {
  return `${NAME_WORD[languageCode]}: ${name.trim()}.`;
}

/** The recording types Hear can use. */
export const AUDIO_EXTENSION: Record<string, string> = {
  "audio/webm": "webm",
  "audio/mp4": "mp4",
  "audio/x-m4a": "m4a",
  "audio/mpeg": "mp3",
  "audio/ogg": "ogg",
  "audio/wav": "wav",
  "audio/x-wav": "wav",
};

async function hear(item: ItemRow): Promise<StepOutcome> {
  if (!item.audio_data) throw new NotScorable("no_recording");
  // Browsers send "audio/webm;codecs=opus".
  const mime = (item.audio_mime ?? "").split(";")[0].trim().toLowerCase();
  const extension = AUDIO_EXTENSION[mime];
  if (!extension) throw new NotScorable("unsupported_audio_type");
  // No keyterms: hinting the name would give Saaras the answer.
  const { transcript } = await transcribeSpeech({
    audioBuffer: item.audio_data,
    filename: `recording.${extension}`,
    mimeType: mime,
    languageCode: item.native_language,
  });
  // More likely a silent clip than a misheard name.
  if (!transcript) throw new NotScorable("empty_transcript");
  // Saaras writes some names in Latin letters, so either spelling counts.
  return {
    modelOutput: transcript,
    autoPassed:
      containsName(transcript, item.expected_native) || containsName(transcript, item.expected_en),
  };
}

/** transliterateName hands back its input when Sarvam sends no text. */
async function transliterate(
  input: string,
  from: LanguageCode | "en-IN",
  to: LanguageCode | "en-IN"
): Promise<string> {
  const output = await transliterateName({
    input,
    sourceLanguageCode: from,
    targetLanguageCode: to,
  });
  if (!output || output === input.trim()) throw new NotScorable("no_transliteration");
  return output;
}

async function write(item: ItemRow): Promise<StepOutcome> {
  const native = await transliterate(item.expected_en, "en-IN", item.native_language);
  const backToEnglish = await transliterate(native, item.native_language, "en-IN");
  // The owner's native spelling decides. The way back is recorded, not scored:
  // a wrong spelling can still survive the round trip.
  return {
    modelOutput: native,
    roundTripOutput: backToEnglish,
    autoPassed: sameName(native, item.expected_native),
  };
}

async function say(item: ItemRow): Promise<StepOutcome> {
  const { audioBase64 } = await synthesizeSpeech({
    text: spokenSentence(item.expected_native, item.native_language),
    languageCode: item.native_language,
  });
  const data = Buffer.from(audioBase64, "base64");
  const { transcript } = await transcribeSpeech({
    audioBuffer: data,
    filename: "say.wav",
    mimeType: "audio/wav",
    languageCode: item.native_language,
  });
  return {
    modelOutput: transcript,
    autoPassed:
      containsName(transcript, item.expected_native) || containsName(transcript, item.expected_en),
    // The owner must judge this exact clip, not a new one.
    audio: { data, mime: "audio/wav" },
  };
}

const STEPS: Record<BatchStep, (item: ItemRow) => Promise<StepOutcome>> = { hear, write, say };

/** Writes one result. Returns false if the item already had one for this step. */
export async function saveResult(
  itemId: string,
  step: AgniparikshaStep,
  outcome: StepOutcome
): Promise<boolean> {
  const inserted = await dbQuery(
    `INSERT INTO agnipariksha_results
       (item_id, step, model_output, auto_passed, round_trip_output, audio_data, audio_mime)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     ON CONFLICT (item_id, step) DO NOTHING`,
    [
      itemId,
      step,
      outcome.modelOutput,
      outcome.autoPassed,
      outcome.roundTripOutput ?? null,
      outcome.audio?.data ?? null,
      outcome.audio?.mime ?? null,
    ]
  );
  return inserted.rowCount === 1;
}

function errorCode(error: unknown): string {
  if (error instanceof NotScorable) return error.message;
  if (error instanceof SarvamApiError) return `sarvam_${error.status}`;
  return "internal_error";
}

/**
 * Runs one step for the next few items that have no result yet. A failed
 * Sarvam call writes no row, so our errors never count as model failures.
 */
export async function runBatch(
  step: BatchStep,
  limit: number,
  after: string | null
): Promise<BatchResult> {
  const audioColumns = step === "hear" ? "i.audio_data, i.audio_mime" : "NULL AS audio_data, NULL AS audio_mime";
  const { rows } = await dbQuery<ItemRow>(
    `SELECT i.id, v.native_language, i.expected_en, i.expected_native, ${audioColumns}
     FROM agnipariksha_items i
     JOIN agnipariksha_volunteers v ON v.id = i.volunteer_id
     WHERE NOT EXISTS (
         SELECT 1 FROM agnipariksha_results r WHERE r.item_id = i.id AND r.step = $1)
       AND ($2::uuid IS NULL OR i.id > $2::uuid)
       ${step === "hear" ? "AND i.audio_data IS NOT NULL" : ""}
     ORDER BY i.id
     LIMIT $3`,
    [step, after, limit]
  );

  const result: BatchResult = {
    step,
    recorded: 0,
    autoPassed: 0,
    failed: [],
    nextCursor: rows.length === limit ? rows[rows.length - 1].id : null,
  };
  const queue = [...rows];
  const worker = async () => {
    for (let item = queue.shift(); item; item = queue.shift()) {
      try {
        const outcome = await STEPS[step](item);
        if (await saveResult(item.id, step, outcome)) {
          result.recorded += 1;
          if (outcome.autoPassed) result.autoPassed += 1;
        }
      } catch (error) {
        result.failed.push({ itemId: item.id, error: errorCode(error) });
      }
    }
  };
  await Promise.all(Array.from({ length: PARALLEL_ITEMS }, worker));
  return result;
}
