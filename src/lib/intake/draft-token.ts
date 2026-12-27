import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { getAuthSecret } from "@/lib/auth/session";
import type { VoiceIntakeResponse } from "@/types/pramaan";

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

function signature(encoded: string): string {
  // The prefix keeps drafts and organiser sessions, which share a secret, from standing in for each other.
  return createHmac("sha256", getAuthSecret()).update(`card-draft:${encoded}`).digest("base64url");
}

export function newDraft(
  input: Pick<DraftPayload, "eventId" | "source" | "draft"> & Partial<Pick<DraftPayload, "prismConfidence" | "flagReasons">>
): DraftPayload {
  return { prismConfidence: null, flagReasons: [], ...input, cardId: randomUUID() };
}

export function signDraft(payload: DraftPayload, now: number = Date.now()): string {
  const exp = Math.floor(now / 1000) + TTL_SECONDS;
  const encoded = Buffer.from(JSON.stringify({ ...payload, exp }), "utf8").toString("base64url");
  return `${encoded}.${signature(encoded)}`;
}

/** The draft, or null when the token was changed, has expired or is not a draft. */
export function readDraft(token: string, now: number = Date.now()): DraftPayload | null {
  const [encoded, given, ...rest] = token.split(".");
  if (!encoded || !given || rest.length > 0) return null;
  const expected = Buffer.from(signature(encoded));
  const actual = Buffer.from(given);
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return null;
  // Signed by us, so the shape can be trusted from here.
  const { exp, ...payload } = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as DraftPayload & { exp: number };
  return exp > Math.floor(now / 1000) ? payload : null;
}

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
