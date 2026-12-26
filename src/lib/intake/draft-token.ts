// A voice draft travels through the browser before it is saved. The server
// signs it, so what gets saved is what the holder said and heard read back.

import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { getAuthSecret } from "@/lib/auth/session";
import type { VoiceIntakeResponse } from "@/types/pramaan";

export const DRAFT_TTL_SECONDS = 60 * 60;

export interface SignedDraft {
  /** The id the card will have, so confirming twice makes one card. */
  cardId: string;
  eventId: string;
  draft: VoiceIntakeResponse["cardDraft"];
  exp: number;
}

/** The prefix keeps these apart from session tokens, which use the same secret. */
function signature(encoded: string): Buffer {
  return createHmac("sha256", getAuthSecret()).update(`voice-draft:${encoded}`).digest();
}

export function sealDraft(draft: SignedDraft["draft"], eventId: string): string {
  const payload: SignedDraft = {
    cardId: randomUUID(),
    eventId,
    draft,
    exp: Math.floor(Date.now() / 1000) + DRAFT_TTL_SECONDS,
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${encoded}.${signature(encoded).toString("base64url")}`;
}

/** The signed draft, or null when the token was changed or is too old. */
export function openDraft(token: string): SignedDraft | null {
  const [encoded, sent, ...rest] = token.split(".");
  if (!encoded || !sent || rest.length > 0) return null;
  const expected = Buffer.from(signature(encoded).toString("base64url"));
  const given = Buffer.from(sent);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  const payload = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as SignedDraft;
  return payload.exp > Math.floor(Date.now() / 1000) ? payload : null;
}
