import { me } from "@/components/app/me";
import { claims } from "@/components/participant/claims";
import { savedBadge, savedCaptions } from "./flow";

/** Takes a badge off this phone. The badge itself stays with the organiser. */
export function forgetBadge(eventId: string, cardId: string): void {
  savedBadge.write(eventId, null);
  savedCaptions.write(cardId, null);
  claims.write(cardId, null);
  me.update(cardId, null);
}

/** For someone who is leaving this phone: the badge it made last goes too, or the next person would be shown it. */
export function forgetLastBadge(): void {
  const last = me.read();
  if (last) forgetBadge(last.eventId, last.cardId);
}
