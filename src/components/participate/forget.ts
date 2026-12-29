import { pickedLanguage } from "@/components/app/language";
import { me } from "@/components/app/me";
import { claims } from "@/components/participant/claims";
import { forgetPosts } from "@/components/post/visit-store";
import { savedBadge, savedCaptions } from "./flow";

/** Takes a badge and its posts off this phone. The badge itself stays with the organiser. */
export function forgetBadge(eventId: string, cardId: string): void {
  savedBadge.write(eventId, null);
  savedCaptions.write(cardId, null);
  claims.write(cardId, null);
  pickedLanguage.write(null);
  me.update(cardId, null);
  forgetPosts(cardId);
}

/** For someone who is leaving this phone: the badge it made last goes too, or the next person would be shown it. */
export function forgetLastBadge(): void {
  const last = me.read();
  if (last) forgetBadge(last.eventId, last.cardId);
}
