// What happens to a draft between "Looks good" and the organiser's queue.

import { z } from "zod";
import { cleanName, isEntirelyInScript, scriptNameOf } from "./doc-fields";
import { assertNotGovIdLookalike, GovIdBlockedError } from "@/lib/safety/gov-id-guard";
import { changedFields, type DraftPayload } from "./draft-token";
import { IntakeError, eventFieldNames, type CardDraft } from "./voice-pipeline";

const MISSING = "Missing required field: ";
const NO_NATIVE_NAME = "Native script name could not be generated, English name is shown instead";

export const EditsSchema = z
  .object({
    fullNameEn: z.string().max(120),
    fullNameNative: z.string().max(200),
    fields: z.record(z.string().max(60), z.string().max(200)),
  })
  .partial();

export type TypedEdits = z.infer<typeof EditsSchema>;

/** Puts typed changes into the draft, with a note for the organiser about each one. */
export function applyEdits(signed: DraftPayload, edits: TypedEdits): DraftPayload {
  const before = signed.draft;
  const typed = (value: string | undefined, old: string) => (value === undefined || value === old ? old : cleanName(value));
  const fullNameEn = typed(edits.fullNameEn, before.fullNameEn);
  const fullNameNative = typed(edits.fullNameNative, before.fullNameNative);
  if (fullNameNative !== before.fullNameNative && fullNameNative && !isEntirelyInScript(fullNameNative, before.languageCode)) {
    throw new IntakeError(`Write the second name in ${scriptNameOf(before.languageCode)} script.`, 422, "WRONG_SCRIPT");
  }
  const fields = { ...before.fields };
  for (const [field, value] of Object.entries(edits.fields ?? {})) fields[field] = typed(value, before.fields[field] ?? "");
  const draft: CardDraft = { ...before, fullNameEn, fullNameNative, fields };

  const flagReasons = [...signed.flagReasons];
  const nameTyped = fullNameEn !== before.fullNameEn || fullNameNative !== before.fullNameNative;
  if (nameTyped) {
    flagReasons.push(
      `Name was typed by the participant as "${fullNameEn}" / "${fullNameNative}", it was "${before.fullNameEn}" / "${before.fullNameNative}"`
    );
  }
  for (const field of changedFields(before, draft)) {
    if (fields[field]) flagReasons.push(`${field} was typed by the participant as "${fields[field]}"`);
  }
  return { ...signed, draft, flagReasons, prismConfidence: nameTyped ? null : signed.prismConfidence };
}

/** The draft as it will be saved: only the event's details, and the final notes for the organiser. */
export function finaliseDraft(signed: DraftPayload, edits: TypedEdits, requiredFields: string[]): DraftPayload {
  const wanted = eventFieldNames(requiredFields);
  const known = Object.fromEntries(Object.entries(edits.fields ?? {}).filter(([field]) => wanted.includes(field)));
  const edited = applyEdits(signed, { ...edits, fields: known });
  const { fullNameEn } = edited.draft;
  if (!/\p{Script=Latin}/u.test(fullNameEn)) {
    throw new IntakeError("Add your name in English letters.", 422, "NAME_REQUIRED");
  }
  const fullNameNative = edited.draft.fullNameNative || fullNameEn;
  const fields = Object.fromEntries(wanted.filter((field) => edited.draft.fields[field]).map((field) => [field, edited.draft.fields[field]]));

  const flagReasons = edited.flagReasons.filter((reason) => !reason.startsWith(MISSING) && reason !== NO_NATIVE_NAME);
  if (fullNameNative === fullNameEn) flagReasons.push(NO_NATIVE_NAME);
  flagReasons.push(...wanted.filter((field) => !fields[field]).map((field) => MISSING + field));
  try {
    assertNotGovIdLookalike(fullNameEn, ...Object.values(fields));
  } catch (error) {
    if (!(error instanceof GovIdBlockedError)) throw error;
    flagReasons.push(`The details mention a government ID ("${error.matchedTerm}")`);
  }
  return { ...edited, draft: { ...edited.draft, fullNameNative, fields }, flagReasons };
}
