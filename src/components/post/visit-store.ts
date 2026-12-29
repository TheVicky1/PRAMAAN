import { me } from "@/components/app/me";
import { draftKey, type Made, type Saved } from "./made";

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

/** An older version of the page may have saved something else. That counts as nothing saved. */
const parse = (text: string | null) => quietly(() => {
  const kept = JSON.parse(text ?? "null") as Saved | null;
  if (!kept || !Array.isArray(kept.said) || typeof kept.drafts !== "object" || !kept.drafts) return null;
  if ([kept.step, kept.language, kept.name, kept.nameNative].some((one) => typeof one !== "string")) return null;
  return Object.values(kept.drafts).every((draft) => draft?.state !== "done" || (draft.history?.now?.text && draft.history.now.design)) ? kept : null;
});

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

/** A post that is written already, with where it goes. */
export type WrittenPost = Made & Pick<Saved, "platform" | "language" | "name" | "nameNative">;

/** The post this badge has about this event: the one that was open last, or else any that is written. */
export function writtenPost(cardId: string, eventId: string): WrittenPost | null {
  const saved = readVisit({ cardId, eventId });
  if (!saved) return null;
  const { platform, language, name, nameNative, drafts } = saved;
  const draft = [drafts[draftKey(saved.voice, saved.angle)], ...Object.values(drafts)].find((one) => one?.state === "done");
  return draft?.state === "done" ? { ...draft.history.now, platform, language, name, nameNative } : null;
}

export const hasPost = (cardId: string, eventId: string): boolean => writtenPost(cardId, eventId) !== null;

const FORGOT = "pramaan-forgot";

/** Takes everything whose name starts like this off the phone and out of this tab. */
export function clearAll(prefix: string): void {
  for (const storage of ["localStorage", "sessionStorage"] as const) {
    quietly(() => {
      const kept = window[storage];
      const keys = Array.from({ length: kept.length }, (_, index) => kept.key(index));
      for (const one of keys) if (one?.startsWith(prefix)) kept.removeItem(one);
    });
  }
}

/**
 * Takes a badge's posts off this phone. An open studio starts again, unless it was
 * the organiser who removed the badge: then the person keeps what is on the screen.
 */
export function forgetPosts(cardId: string, keepOpen = false): void {
  clearAll(`${PREFIX}${cardId}:`);
  if (!keepOpen) window.dispatchEvent(new CustomEvent(FORGOT, { detail: cardId }));
}

/** For someone who is leaving this phone. It also takes the posts of people without a badge. */
export function forgetEveryPost(): void {
  clearAll(PREFIX);
  window.dispatchEvent(new CustomEvent(FORGOT, { detail: null }));
}

/** Tells an open studio whose posts are gone. Null means everybody's. */
export function onForgotten(tell: (cardId: string | null) => void): () => void {
  const heard = (event: Event) => tell((event as CustomEvent<string | null>).detail);
  window.addEventListener(FORGOT, heard);
  return () => window.removeEventListener(FORGOT, heard);
}
