import { z } from "zod";
import { chatComplete } from "@/lib/sarvam";
import { dictateClip } from "@/lib/sarvam/dictate";
import { checkNameAgainstTranscript, isLatinScript } from "./name-preservation";

export const MAX_ROSTER_ROWS = 100;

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
  constructor(message: string) {
    super(message);
    this.name = "ModelOutputError";
  }
}

export interface RosterDeps {
  dictate: typeof dictateClip;
  chat: typeof chatComplete;
}

const defaultDeps: RosterDeps = { dictate: dictateClip, chat: chatComplete };

const ModelRowSchema = z.object({
  fullNameEn: z.string(),
  role: z.string().nullish(),
  fields: z.record(z.unknown()).nullish(),
});
const ModelOutputSchema = z.object({ rows: z.array(ModelRowSchema) });

export type ModelRosterRow = z.infer<typeof ModelRowSchema>;

/** Reads the model reply. Throws ModelOutputError when it is not the JSON we asked for. */
export function parseModelRoster(raw: string): ModelRosterRow[] {
  const match = raw.match(/\{[\s\S]*\}/);
  if (!match) throw new ModelOutputError("The model did not return JSON.");
  let json: unknown;
  try {
    json = JSON.parse(match[0]);
  } catch {
    throw new ModelOutputError("The model returned malformed JSON.");
  }
  const parsed = ModelOutputSchema.safeParse(json);
  if (!parsed.success) {
    throw new ModelOutputError("The model JSON did not have a rows list.");
  }
  return parsed.data.rows;
}

function cleanFields(fields: ModelRosterRow["fields"]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(fields ?? {})) {
    if (value === null || value === undefined) continue;
    const text = String(value).trim();
    if (key.trim() && text) out[key.trim()] = text;
  }
  return out;
}

/** Applies the name-preservation check to every model row. */
export function buildDraftRows(
  modelRows: ModelRosterRow[],
  transcript: string,
  cleanedText: string
): RosterDraftRow[] {
  const rows: RosterDraftRow[] = [];
  for (const modelRow of modelRows.slice(0, MAX_ROSTER_ROWS)) {
    if (!modelRow.fullNameEn.trim()) continue;
    const check = checkNameAgainstTranscript(modelRow.fullNameEn, transcript, cleanedText);
    const row: RosterDraftRow = {
      fullNameEn: check.name,
      role: (modelRow.role ?? "").trim(),
      fields: cleanFields(modelRow.fields),
      needsReview: check.needsReview,
      reviewReasons: [...check.reasons],
    };
    if (!isLatinScript(check.name)) {
      // No model is allowed to pick the English spelling of a name on its own.
      row.fullNameNative = check.name;
      row.fullNameEn = "";
      row.needsReview = true;
      row.reviewReasons.push(
        "The name was heard in native script. Type the English spelling."
      );
    }
    rows.push(row);
  }
  return rows;
}

function systemPrompt(fieldHints: string[]): string {
  return [
    "You turn an event organiser's dictated note into a roster.",
    'Return ONLY valid JSON: {"rows":[{"fullNameEn":string,"role":string,"fields":{}}]}.',
    "One row per person. Copy every name exactly as it is written in the note, letter for letter, in the same script.",
    "Never correct, translate, transliterate, shorten or expand a name.",
    'role is the role said for that person or group (for example "Mentor"), or "" when none was said.',
    `fields holds other details said about the person as short strings. Preferred keys: ${fieldHints.join(", ") || "college"}.`,
    "Do not invent people or details that are not in the note.",
  ].join(" ");
}

/**
 * Dictate -> 105B structuring -> name-preservation check. Returns a draft for
 * the organiser to review. It does not write anything to the database.
 */
export async function buildRosterDraft(
  input: { audio: Blob; fileName?: string; languageCode: string; fieldHints?: string[] },
  deps: RosterDeps = defaultDeps
): Promise<DictateRosterResponse> {
  const dictated = await deps.dictate({
    audio: input.audio,
    fileName: input.fileName,
    languageCode: input.languageCode,
  });
  if (!dictated.transcript) throw new EmptyTranscriptError();

  const raw = await deps.chat({
    messages: [
      { role: "system", content: systemPrompt(input.fieldHints ?? []) },
      { role: "user", content: dictated.text },
    ],
    temperature: 0,
    maxTokens: 4096,
  });

  return {
    rows: buildDraftRows(parseModelRoster(raw), dictated.transcript, dictated.text),
    transcript: dictated.transcript,
    cleanedText: dictated.text,
  };
}
