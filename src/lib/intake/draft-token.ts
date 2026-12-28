import { randomUUID } from "node:crypto";
import { readToken, signToken } from "@/lib/auth/signed-token";
import type { LanguageCode, VoiceIntakeResponse } from "@/types/pramaan";

const TTL_SECONDS = 2 * 60 * 60;

/** A card the holder has not confirmed yet. Signed, so the browser can carry it but not change it. */
export interface DraftPayload {
  eventId: string;
  /** Chosen up front and kept through corrections, so confirming twice saves one card. */
  cardId: string;
  source: "voice" | "document";
  draft: VoiceIntakeResponse["cardDraft"];
  prismConfidence: number | null;
  /** For the organiser. */
  flagReasons: string[];
}

export function newDraft(
  input: Pick<DraftPayload, "eventId" | "source" | "draft"> & Partial<Pick<DraftPayload, "prismConfidence" | "flagReasons">>
): DraftPayload {
  return { prismConfidence: null, flagReasons: [], ...input, cardId: randomUUID() };
}

export function signDraft(payload: DraftPayload, now: number = Date.now()): string {
  return signToken("card-draft", payload, TTL_SECONDS, now);
}

/** The draft, or null when the token was changed, has expired or is not a draft. */
export function readDraft(token: string, now: number = Date.now()): DraftPayload | null {
  return readToken<DraftPayload>("card-draft", token, now);
}

/** Words the server wrote for one badge. Signed, so /api/read-back cannot be used to speak any other text. */
export interface ReadBackPayload {
  text: string;
  languageCode: LanguageCode;
}

export const signReadBack = (payload: ReadBackPayload, now: number = Date.now()) =>
  signToken("read-back", payload, TTL_SECONDS, now);

export const readReadBack = (token: string, now: number = Date.now()) =>
  readToken<ReadBackPayload>("read-back", token, now);

export const changedFields = (before: DraftPayload["draft"], after: DraftPayload["draft"]) =>
  [...new Set([...Object.keys(before.fields), ...Object.keys(after.fields)])].filter(
    (field) => (before.fields[field] ?? "") !== (after.fields[field] ?? "")
  );

/**
 * Carries the organiser's notes over a voice correction. A name read from a
 * document and then changed by voice was never compared, so its score goes.
 */
export function afterVoiceCorrection(signed: DraftPayload, draft: DraftPayload["draft"]): DraftPayload {
  if (signed.source === "voice") return { ...signed, draft };
  const flagReasons = [...signed.flagReasons];
  const nameChanged =
    draft.fullNameEn !== signed.draft.fullNameEn || draft.fullNameNative !== signed.draft.fullNameNative;
  if (nameChanged) {
    flagReasons.push(`Name was changed by voice from "${signed.draft.fullNameEn}" to "${draft.fullNameEn}" after the document was read`);
  }
  for (const field of changedFields(signed.draft, draft)) {
    flagReasons.push(`${field} was changed by voice to "${draft.fields[field] ?? ""}" after the document was read`);
  }
  return { ...signed, draft, flagReasons, prismConfidence: nameChanged ? null : signed.prismConfidence };
}
