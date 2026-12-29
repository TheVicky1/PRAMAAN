import { me } from "@/components/app/me";
import { savedBadge } from "@/components/participate/flow";
import { ParticipateError, call, getCard } from "@/components/participate/participate-api";
import type { PublicEvent } from "@/lib/events/public-event";
import type { MyBadge } from "./participant-api";

/** Badges made on this phone. They need no account. One that was removed is left out. */
export async function phoneBadges(signal: AbortSignal): Promise<MyBadge[]> {
  const found = await Promise.all(savedBadge.all().map(async ({ eventId, cardId }): Promise<MyBadge | null> => {
    try {
      const [card, { event }] = await Promise.all([
        getCard(cardId, signal),
        call<{ event: Omit<PublicEvent, "issuerName"> }>(`/api/events/${encodeURIComponent(eventId)}`, {}, signal),
      ]);
      const { status, languageCode, fullNameEn, fullNameNative, fields, issuerName } = card;
      const { id, name, themeConfig, logoUrl, hashtag, socialHandles } = event;
      return { cardId, status, languageCode, fullNameEn, fullNameNative, fields, event: { id, name, themeConfig, logoUrl, hashtag, socialHandles, issuerName } };
    } catch (error) {
      if (error instanceof ParticipateError && (error.status === 400 || error.status === 404)) return null;
      throw error;
    }
  }));
  return found.filter((badge) => badge !== null);
}

/** The account's badges and the phone's, each once. The one made last on this phone comes first. */
export function together(account: MyBadge[], phone: MyBadge[]): MyBadge[] {
  const saved = new Set(account.map(({ cardId }) => cardId));
  const all = [...phone.filter(({ cardId }) => !saved.has(cardId)), ...account];
  const last = me.read()?.cardId;
  return [...all.filter(({ cardId }) => cardId === last), ...all.filter(({ cardId }) => cardId !== last)];
}
