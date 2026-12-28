// Sarvam allows 60 requests a minute of each kind for the whole project. All
// posts together leave some of them free, because a badge can't be made without.

import { checkRateLimit, giveBackRateLimit } from "@/lib/intake/guards";
import { SarvamApiError } from "@/lib/sarvam/client";

const LIMIT = { chats: 40, scripts: 30 } as const;
export type Share = keyof typeof LIMIT;
export const CHATS_PER_MINUTE = LIMIT.chats;
export const SCRIPTS_PER_MINUTE = LIMIT.scripts;

/** Takes all the requests a piece of work needs, or none of them and throws. */
export function take(share: Share, amount: number): void {
  for (let taken = 0; taken < amount; taken += 1) {
    if (checkRateLimit(`post-${share}`, LIMIT[share], 60_000).ok) continue;
    giveBack(share, taken);
    throw new SarvamApiError("Posts have used their share for this minute.", 429, share);
  }
}

/** For requests that were taken and then not needed. */
export function giveBack(share: Share, amount: number): void {
  for (let given = 0; given < amount; given += 1) giveBackRateLimit(`post-${share}`);
}
