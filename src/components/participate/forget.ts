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
