import { readToken, signToken } from "@/lib/auth/signed-token";

/** People may make an account long after the event. */
const TTL_SECONDS = 90 * 24 * 60 * 60;

/**
 * Proof that a badge is yours, given only to the phone that made it. The card
 * ID alone proves nothing, because it is in the QR code.
 */
export const signClaim = (cardId: string, now?: number) => signToken("card-claim", { cardId }, TTL_SECONDS, now);

export const readClaim = (token: string, now?: number) =>
  readToken<{ cardId: string }>("card-claim", token, now)?.cardId ?? null;
