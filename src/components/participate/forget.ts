import { pickedLanguage } from "@/components/app/language";
import { me } from "@/components/app/me";
import { claims } from "@/components/participant/claims";
import { clearAll, forgetEveryPost, forgetPosts } from "@/components/post/visit-store";
import { savedBadge, savedCaptions } from "./flow";

/** Takes one badge and its posts off this phone. The badge itself stays with the organiser. */
export function forgetBadge(eventId: string, cardId: string): void {
  savedBadge.write(eventId, null);
  savedCaptions.write(cardId, null);
  claims.write(cardId, null);
  pickedLanguage.write(null);
  me.update(cardId, null);
  forgetPosts(cardId);
}

/**
 * For "Not you?" and signing out. Everything goes, also the badges and posts of older
 * events, or the next person on this phone could read them. The organisers keep the badges.
 */
export function forgetPhone(): void {
  for (const { cardId } of savedBadge.all()) claims.write(cardId, null);
  for (const prefix of ["pramaan-badge:", "pramaan-caption:", "pramaan-claim:"]) clearAll(prefix);
  pickedLanguage.write(null);
  me.write(null);
  forgetEveryPost();
}
