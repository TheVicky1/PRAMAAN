import { call, getCard, ParticipateError } from "@/components/participate/participate-api";
import type { PublicEvent } from "@/lib/events/public-event";
import type { CardStatus, EventConfig, LanguageCode } from "@/types/pramaan";

/** One badge as GET /api/participant/cards lists it. */
export interface MyBadge {
  cardId: string;
  status: CardStatus;
  languageCode: LanguageCode;
  fullNameEn: string;
  fullNameNative: string;
  event: PublicEvent;
}

const PREFIX = "pramaan-badge:";

/** The event a badge made on this phone belongs to. */
export function eventOnThisPhone(cardId: string): string | null {
  try {
    for (let index = 0; index < localStorage.length; index += 1) {
      const key = localStorage.key(index);
      if (key?.startsWith(PREFIX) && localStorage.getItem(key) === cardId) return key.slice(PREFIX.length);
    }
  } catch {
    // Private browsing can refuse storage.
  }
  return null;
}

/**
 * Finds a badge that belongs to this person: made on this phone, or saved in
 * their account. Knowing a card id is not enough, because QR codes hold it.
 */
export async function findMyBadge(cardId: string, signal: AbortSignal): Promise<MyBadge> {
  const eventId = eventOnThisPhone(cardId);
  if (eventId) {
    const [card, { event }] = await Promise.all([
      getCard(cardId, signal),
      call<{ event: EventConfig }>(`/api/events/${encodeURIComponent(eventId)}`, {}, signal),
    ]);
    const { status, languageCode, fullNameEn, fullNameNative, issuerName } = card;
    const { id, name, themeConfig, logoUrl, hashtag, socialHandles } = event;
    return { cardId, status, languageCode, fullNameEn, fullNameNative, event: { id, name, themeConfig, logoUrl, hashtag, socialHandles, issuerName } };
  }
  const { cards } = await call<{ cards: MyBadge[] }>("/api/participant/cards", { cache: "no-store" }, signal);
  const mine = cards.find((card) => card.cardId === cardId);
  if (!mine) throw new ParticipateError("This badge is not in your account.", "NOT_YOURS", 404);
  return mine;
}
