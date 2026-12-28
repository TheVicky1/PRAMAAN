import type { PublicEvent } from "@/lib/events/public-event";
import { withTags, type Angle, type Platform, type PostText, type Voice } from "@/lib/post/posts";
import type { SpokenName } from "@/lib/post/names";
import type { Changed } from "@/lib/post/writer";
import type { LanguageCode } from "@/types/pramaan";
import { FIRST_LOOK, newDesign, startHistory, switchTemplate, type Design, type History } from "./design";

/** One post: its words and its picture. They are undone together. */
export interface Made {
  text: PostText;
  design: Design;
}

export type Draft =
  | { state: "writing" }
  /** `own` means Sarvam could not write it, so it is the person's own words. */
  | { state: "done"; own: boolean; history: History<Made> };

export type DraftKey = `${Voice}:${Angle}`;
export type Drafts = Partial<Record<DraftKey, Draft>>;
export const draftKey = (voice: Voice, angle: Angle): DraftKey => `${voice}:${angle}`;

export const firstDraft = (text: PostText, angle: Angle, own: boolean): Draft => ({
  state: "done", own, history: startHistory({ text, design: newDesign(FIRST_LOOK[angle]) }),
});

/** Puts a spoken change on a post. New words also replace words typed on the picture. */
export function applyChange({ text, design }: Made, changed: Pick<Changed, "post" | "background" | "design">): Made {
  let next = changed.design && changed.design !== design.template ? switchTemplate(design, changed.design) : design;
  if (changed.background) next = { ...next, background: changed.background };
  if (changed.post) {
    const changes = { ...next.changes };
    for (const id of ["headline", "detail"] as const) {
      if (changes[id] && changed.post[id] !== text[id]) {
        const kept = { ...changes[id] };
        delete kept.text;
        changes[id] = kept;
      }
    }
    next = { ...next, changes };
  }
  return { text: changed.post ?? text, design: next };
}

export const tagsOf = (event: PublicEvent) => [event.hashtag?.trim(), event.socialHandles?.trim()].filter(Boolean).join(" ");

/** What goes out: the words, and the event's own hashtag. */
export const captionFor = (text: PostText, platform: Platform, event: PublicEvent) => withTags(platform, text[platform], tagsOf(event));

/** For an event that is not on PRAMAAN. */
export const ownEvent = (name: string): PublicEvent => ({
  id: "", name, logoUrl: null, hashtag: null, socialHandles: null, issuerName: "",
  themeConfig: { primaryColor: "#0b6f67", accentColor: "#ffc72c", badgeStyle: "arch", fields: [] },
});

/** What a visit remembers, so opening another app to post does not lose the work. */
export interface Saved {
  step: "talk" | "question" | "choose" | "finish";
  language: LanguageCode;
  said: string[];
  question: string;
  names?: SpokenName[];
  name: string;
  nameNative: string;
  eventName: string;
  voice: Voice;
  angle: Angle;
  platform: Platform;
  drafts: Drafts;
}

const storeKey = (visit: string) => `pramaan-post:${visit}`;

/** Photos are left out, because they are too big for this storage. */
export function saveVisit(visit: string, saved: Saved): void {
  const drafts: Drafts = {};
  for (const [key, draft] of Object.entries(saved.drafts) as [DraftKey, Draft][]) {
    if (draft.state !== "done") continue;
    const { text, design } = draft.history.now;
    drafts[key] = { ...draft, history: startHistory({ text, design: { ...design, photo: null } }) };
  }
  try {
    sessionStorage.setItem(storeKey(visit), JSON.stringify({ ...saved, drafts }));
  } catch {
    // Private browsing can refuse storage.
  }
}

export function savedVisit(visit: string): Saved | null {
  try {
    return JSON.parse(sessionStorage.getItem(storeKey(visit)) ?? "null") as Saved | null;
  } catch {
    return null;
  }
}

export function forgetVisit(visit: string): void {
  try {
    sessionStorage.removeItem(storeKey(visit));
  } catch {
    // Nothing was stored then.
  }
}
