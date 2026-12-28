import { ParticipateError } from "@/components/participate/participate-api";
import { saveBadge } from "./participant-api";

/**
 * What this phone can prove about a badge. A token lets whoever holds it save the badge to
 * their account, so it never goes into an address. Null: made before accounts, or on another phone.
 */
export type Claim = { token: string } | "saved" | null;

const key = (cardId: string) => `pramaan-claim:${cardId}`;
const SAVED = "saved";

/** Private browsing can refuse storage. What it refused is kept here until the page is reloaded. */
const refused = new Map<string, Claim>();

export const claims = {
  read: (cardId: string): Claim => {
    const held = refused.get(cardId);
    if (held) return held;
    try {
      const kept = localStorage.getItem(key(cardId));
      return kept === SAVED ? SAVED : kept ? { token: kept } : null;
    } catch {
      return null;
    }
  },
  write: (cardId: string, claim: Claim) => {
    refused.delete(cardId);
    try {
      if (claim) localStorage.setItem(key(cardId), claim === SAVED ? SAVED : claim.token);
      else localStorage.removeItem(key(cardId));
    } catch {
      if (claim) refused.set(cardId, claim);
    }
  },
};

const isToken = (claim: Claim): claim is { token: string } => claim !== null && claim !== SAVED;

export const canSave = (cardId: string) => isToken(claims.read(cardId));

/** Saves one badge to the account that is signed in. A token that can never work again is dropped. */
export async function saveFromPhone(cardId: string, signal: AbortSignal): Promise<void> {
  const claim = claims.read(cardId);
  if (!isToken(claim)) return;
  try {
    await saveBadge(claim.token, signal);
    claims.write(cardId, SAVED);
  } catch (error) {
    if (error instanceof ParticipateError && [400, 404, 409, 410].includes(error.status)) claims.write(cardId, null);
    throw error;
  }
}
