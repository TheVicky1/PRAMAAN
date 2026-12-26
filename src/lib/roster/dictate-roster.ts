import { z } from "zod";
import { chatComplete } from "@/lib/sarvam";
import { dictateClip } from "@/lib/sarvam/dictate";
import { checkRosterNames, isLatinScript } from "./name-preservation";

export const MAX_ROSTER_ROWS = 100;
export const MAX_VALUE_CHARS = 200;
/** The model is asked this many times before the reply is given up on. */
export const MODEL_ATTEMPTS = 2;

// A row has its own slots for these, so they are not repeated in `fields`.
const NOT_A_FIELD = new Set(["name", "full name", "fullname", "role"]);

export interface RosterDraftRow {
  /** Latin-script name. Empty when the name was heard in a native script. */
  fullNameEn: string;
  /** Set only when the name was heard in a native script. */
  fullNameNative?: string;
  role: string;
  fields: Record<string, string>;
  needsReview: boolean;
  reviewReasons: string[];
}

export interface DictateRosterResponse {
  rows: RosterDraftRow[];
  /** Rows the model returned without a usable name. They are not in `rows`. */
  droppedRows: number;
  transcript: string;
  cleanedText: string;
}

export class EmptyTranscriptError extends Error {
  constructor() {
    super("No speech was heard in the recording.");
    this.name = "EmptyTranscriptError";
  }
}

export class ModelOutputError extends Error {
  /** Length of the model reply. Safe to log; the reply itself is not. */
  readonly replyLength: number;

  constructor(message: string, replyLength: number) {
    super(message);
    this.name = "ModelOutputError";
    this.replyLength = replyLength;
  }
}

export interface RosterDeps {
  dictate: typeof dictateClip;
  chat: typeof chatComplete;
}

const defaultDeps: RosterDeps = { dictate: dictateClip, chat: chatComplete };

const ModelOutputSchema = z.object({ rows: z.array(z.unknown()) });
const ModelRowSchema = z.object({
  fullNameEn: z.string().trim().min(1),
  role: z.string().catch(""),
  fields: z.record(z.unknown()).catch({}),
});

export interface ModelRosterRow {
  fullNameEn: string;
  role?: string | null;
  fields?: Record<string, unknown> | null;
}

/**
 * Reads the model reply. Throws ModelOutputError when it is not the JSON we
 * asked for. Rows are checked one at a time: a row with no usable name is
 * dropped and counted, and the other rows are kept.
 */
export function parseModelRoster(raw: string): { rows: ModelRosterRow[]; dropped: number } {
  const match = raw.match(/\{[\s\S]*\}/);
  if (!match) throw new ModelOutputError("The model did not return JSON.", raw.length);
  let json: unknown;
  try {
    json = JSON.parse(match[0]);
  } catch {
    throw new ModelOutputError("The model returned malformed JSON.", raw.length);
  }
  const parsed = ModelOutputSchema.safeParse(json);
  if (!parsed.success) {
    throw new ModelOutputError("The model JSON did not have a rows list.", raw.length);
  }
  const rows: ModelRosterRow[] = [];
  let dropped = 0;
  for (const candidate of parsed.data.rows) {
    const row = ModelRowSchema.safeParse(candidate);
    if (row.success) rows.push(row.data);
    else dropped += 1;
  }
  return { rows, dropped };
}

function capped(value: string): string {
  return Array.from(value.trim()).slice(0, MAX_VALUE_CHARS).join("");
}

/**
 * Keeps only keys that are in the event's field list (case ignored), under
 * the event's own spelling of the key, and caps each value. The model's keys
 * are never trusted.
 */
function cleanFields(
  fields: ModelRosterRow["fields"],
  eventFields: string[]
): Record<string, string> {
  const allowed = new Map(
    eventFields
      .map((field) => [field.trim().toLowerCase(), field.trim()] as const)
      .filter(([key]) => !NOT_A_FIELD.has(key))
  );
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(fields ?? {})) {
    const eventKey = allowed.get(key.trim().toLowerCase());
    if (!eventKey || value === null || value === undefined) continue;
    const text = capped(String(value));
    if (text) out[eventKey] = text;
  }
  return out;
}

/**
 * Applies the name-preservation check to every model row. At most
 * MAX_ROSTER_ROWS rows are returned.
 */
export function buildDraftRows(
  modelRows: ModelRosterRow[],
  transcript: string,
  cleanedText: string,
  eventFields: string[]
): RosterDraftRow[] {
  const kept = modelRows
    .filter((modelRow) => modelRow.fullNameEn.trim())
    .slice(0, MAX_ROSTER_ROWS)
    .map((modelRow) => ({
      name: modelRow.fullNameEn,
      role: capped(modelRow.role ?? ""),
      fields: cleanFields(modelRow.fields, eventFields),
    }));
  const checks = checkRosterNames(
    kept.map((row) => row.name),
    transcript,
    cleanedText,
    {
      claimedTexts: kept.flatMap((row) => [row.role, ...Object.values(row.fields)]),
      extraStopWords: eventFields,
    }
  );
  const transcriptHasLatin = /\p{Script=Latin}/u.test(transcript);

  const rows: RosterDraftRow[] = [];
  kept.forEach((keptRow, index) => {
    const check = checks[index];
    const row: RosterDraftRow = {
      fullNameEn: check.name,
      role: keptRow.role,
      fields: keptRow.fields,
      needsReview: check.needsReview,
      reviewReasons: [...check.reasons],
    };
    if (isLatinScript(check.name) && !transcriptHasLatin) {
      // The transcript has no English letters, so this spelling is the
      // model's own. It is not shown: no model picks the English spelling.
      row.fullNameEn = "";
      row.needsReview = true;
      row.reviewReasons = [
        "The model wrote this name in English letters, but the transcript is in native script. Type the name from the transcript.",
      ];
    } else if (!isLatinScript(check.name)) {
      // No model is allowed to pick the English spelling of a name on its own.
      row.fullNameNative = check.name;
      row.fullNameEn = "";
      row.needsReview = true;
      row.reviewReasons.push(
        "The name was heard in native script. Type the English spelling."
      );
    }
    rows.push(row);
  });
  return rows;
}

function systemPrompt(allFields: string[]): string {
  const eventFields = allFields.filter((field) => !NOT_A_FIELD.has(field.trim().toLowerCase()));
  return [
    "You turn an event organiser's dictated note into a roster.",
    'Return ONLY valid JSON: {"rows":[{"fullNameEn":string,"role":string,"fields":{}}]}.',
    "One row per person. Copy every name exactly as it is written in the note, letter for letter, in the same script.",
    "Never correct, translate, transliterate, shorten or expand a name.",
    'role is the role said for that person or group (for example "Mentor"), or "" when none was said.',
    eventFields.length > 0
      ? `fields holds other details said about the person as short strings. Use only these keys: ${eventFields.join(", ")}.`
      : "fields must be an empty object.",
    "Do not invent people or details that are not in the note.",
  ].join(" ");
}

/**
 * Dictate -> 105B structuring -> name-preservation check. Returns a draft for
 * the organiser to review. It does not write anything to the database.
 */
export async function buildRosterDraft(
  input: { audio: Blob; fileName?: string; languageCode: string; eventFields?: string[] },
  deps: RosterDeps = defaultDeps
): Promise<DictateRosterResponse> {
  const eventFields = input.eventFields ?? [];
  const dictated = await deps.dictate({
    audio: input.audio,
    fileName: input.fileName,
    languageCode: input.languageCode,
  });
  if (!dictated.transcript) throw new EmptyTranscriptError();

  // In the live run the model now and then gave a reply that was not usable
  // JSON for a clip it handled fine a minute later, so it gets a second try.
  let model: ReturnType<typeof parseModelRoster> | null = null;
  for (let attempt = 1; model === null; attempt++) {
    const raw = await deps.chat({
      messages: [
        { role: "system", content: systemPrompt(eventFields) },
        { role: "user", content: dictated.text },
      ],
      temperature: 0,
      maxTokens: 4096,
    });
    try {
      model = parseModelRoster(raw);
    } catch (error) {
      if (attempt >= MODEL_ATTEMPTS) throw error;
      // Kind of failure and reply length only. The reply itself is not logged.
      console.warn(
        "dictate-roster: model reply unusable, asking again:",
        error instanceof Error ? error.message : "unknown",
        "reply length",
        raw.length
      );
    }
  }
  if (model.dropped > 0) {
    console.warn("dictate-roster: dropped model rows without a usable name:", model.dropped);
  }

  return {
    rows: buildDraftRows(model.rows, dictated.transcript, dictated.text, eventFields),
    droppedRows: model.dropped,
    transcript: dictated.transcript,
    cleanedText: dictated.text,
  };
}
