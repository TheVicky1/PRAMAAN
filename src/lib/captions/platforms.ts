import type { PublicEvent } from "@/lib/events/public-event";

export const PLATFORMS = ["linkedin", "whatsapp", "x", "instagram"] as const;
export type Platform = (typeof PLATFORMS)[number];
export const TOPICS = ["going", "speaking", "built", "won"] as const;
export type Topic = (typeof TOPICS)[number];
export interface Caption {
  english: string;
  native: string;
}
export type PostCaptions = Record<Platform, Caption>;

/** A post on X holds 280, and any link counts as 23 plus the space before it. */
export const X_LIMIT = 280 - 24;

/**
 * `opening`: the first sentence has to fit in what people see before "more".
 * `body`: the longest caption before the hashtags. X is checked by `X_LIMIT`.
 * `hashtags`: how many the post may carry.
 */
export const RULES: Record<Platform, { opening: number; body: number; hashtags: number }> = {
  linkedin: { opening: 140, body: 700, hashtags: 3 },
  whatsapp: { opening: 200, body: 220, hashtags: 1 },
  x: { opening: X_LIMIT, body: X_LIMIT, hashtags: 2 },
  instagram: { opening: 125, body: 450, hashtags: 5 },
};

const letters = new Intl.Segmenter(undefined, { granularity: "grapheme" });
const EMOJI = /\p{Extended_Pictographic}|\p{Regional_Indicator}|\u20e3/u;
/** From twitter-text config v3. All ten Indian scripts are in the first range. */
const COUNTS_ONCE = [[0, 4351], [8192, 8205], [8208, 8223], [8242, 8247]];

/** Length the way X counts it: most letters 1, any emoji 2, other scripts 2. */
export function lengthOnX(text: string): number {
  let total = 0;
  for (const { segment } of letters.segment(text.normalize("NFC").trim())) {
    if (EMOJI.test(segment)) {
      total += 2;
      continue;
    }
    for (const letter of segment) {
      const code = letter.codePointAt(0)!;
      total += COUNTS_ONCE.some(([from, to]) => code >= from && code <= to) ? 1 : 2;
    }
  }
  return total;
}

export const firstSentence = (text: string) => text.match(/^[\s\S]*?[.!?।](?=\s|$)/)?.[0] ?? text;

type Tagged = Pick<PublicEvent, "hashtag" | "socialHandles">;

/** Organisers type these freely: "#A #B", "Sangam Fest" or "@one, @two". */
export function eventTags(event: Tagged): { hashtags: string[]; handles: string[] } {
  const words = (value: string | null) => (value ?? "").split(/[\s,]+/).filter(Boolean);
  const typed = words(event.hashtag);
  const social = words(event.socialHandles);
  const hashtags = typed.some((word) => word.startsWith("#"))
    ? typed.filter((word) => word.startsWith("#"))
    : typed.length > 0 ? [`#${typed.join("")}`] : [];
  const handles = social.length === 1 && /^[\w.]+$/.test(social[0]) ? [`@${social[0]}`] : social.filter((word) => word.startsWith("@"));
  const unique = (list: string[]) => [...new Set(list)].filter((word) => word.length > 1);
  return { hashtags: unique([...hashtags, ...social.filter((word) => word.startsWith("#"))]), handles: unique(handles) };
}

/** Adds the event's hashtags, then its handles. On X, the ones that don't fit are left out whole. */
export function withEventTags(body: string, platform: Platform, event: Tagged): string {
  const { hashtags, handles } = eventTags(event);
  const gap = platform === "x" ? " " : "\n\n";
  let out = body;
  for (const tag of [...hashtags.slice(0, RULES[platform].hashtags), ...handles]) {
    const longer = `${out}${out === body ? gap : " "}${tag}`;
    if (platform !== "x" || lengthOnX(longer) <= X_LIMIT) out = longer;
  }
  return out;
}
