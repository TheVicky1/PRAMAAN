import { me } from "@/components/app/me";
import type { Saved } from "./made";

/**
 * Where a post waits until it is posted. Someone with a badge on this phone gets it
 * back days later, on every page that belongs to the same event. For anyone else it
 * lasts as long as the tab, because nothing on the phone says whose post it is.
 */
export interface Visit {
  /** The badge this post belongs to, or null for someone without one. */
  cardId: string | null;
  /** Null for an event that is not on PRAMAAN. */
  eventId: string | null;
}

const PREFIX = "pramaan-post:";
const key = ({ cardId, eventId }: Visit) => `${PREFIX}${cardId ?? "anyone"}:${eventId ?? "own"}`;

/** Only the badge that "Not you?" can remove may keep a post after the tab is closed. */
const stays = ({ cardId }: Visit) => cardId !== null && me.read()?.cardId === cardId;

/** Private browsing can refuse storage. The page then works until it is closed. */
function quietly<T>(work: () => T): T | null {
  try {
    return work();
  } catch {
    return null;
  }
}

const parse = (text: string | null) => quietly(() => JSON.parse(text ?? "null") as Saved | null);

export function readVisit(visit: Visit): Saved | null {
  const kept = stays(visit) ? quietly(() => localStorage.getItem(key(visit))) : null;
  return parse(kept ?? quietly(() => sessionStorage.getItem(key(visit))));
}

export function writeVisit(visit: Visit, saved: Saved): void {
  quietly(() => (stays(visit) ? localStorage : sessionStorage).setItem(key(visit), JSON.stringify(saved)));
}

export function forgetVisit(visit: Visit): void {
  quietly(() => localStorage.removeItem(key(visit)));
  quietly(() => sessionStorage.removeItem(key(visit)));
}

/** The name and language someone without a badge gave with their post, in this tab. */
export interface Handoff {
  from: Visit;
  languageCode: Saved["language"];
  fullNameEn: string;
  fullNameNative: string;
}

/** What the badge page can start from, so nobody says their name twice. */
export function handoffFor(eventId: string): Handoff | null {
  for (const from of [{ cardId: null, eventId }, { cardId: null, eventId: null }]) {
    const saved = readVisit(from);
    if (saved?.name?.trim()) {
      return { from, languageCode: saved.language, fullNameEn: saved.name.trim(), fullNameNative: saved.nameNative.trim() };
    }
  }
  return null;
}

/** The post made before the badge now belongs to the badge. */
export function giveToBadge(from: Visit, cardId: string): void {
  const saved = readVisit(from);
  if (!saved) return;
  quietly(() => localStorage.setItem(key({ cardId, eventId: from.eventId }), JSON.stringify(saved)));
  forgetVisit(from);
}

/** True when this badge has a post about this event that is written already. */
export function hasPost(cardId: string, eventId: string): boolean {
  const saved = readVisit({ cardId, eventId });
  return Boolean(saved && Object.values(saved.drafts ?? {}).some((draft) => draft?.state === "done"));
}

const FORGOT = "pramaan-forgot";

/**
 * Takes a badge's posts off this phone. An open studio starts again, unless it was
 * the organiser who removed the badge: then the person keeps what is on the screen.
 */
export function forgetPosts(cardId: string, keepOpen = false): void {
  const mine = `${PREFIX}${cardId}:`;
  for (const storage of ["localStorage", "sessionStorage"] as const) {
    quietly(() => {
      const kept = window[storage];
      const keys = Array.from({ length: kept.length }, (_, index) => kept.key(index));
      for (const one of keys) if (one?.startsWith(mine)) kept.removeItem(one);
    });
  }
  if (!keepOpen) window.dispatchEvent(new CustomEvent(FORGOT, { detail: cardId }));
}

export function onForgotten(tell: (cardId: string) => void): () => void {
  const heard = (event: Event) => tell((event as CustomEvent<string>).detail);
  window.addEventListener(FORGOT, heard);
  return () => window.removeEventListener(FORGOT, heard);
}
