// What a post is made of. Used by the page and by the server.

import { X_LIMIT, lengthOnX } from "@/components/card/captions";
import type { LanguageCode } from "@/types/pramaan";

export const ANGLES = ["story", "proud", "funny", "thanks"] as const;
export type Angle = (typeof ANGLES)[number];

export const ANGLE_NAME: Record<Angle, string> = { story: "The story", proud: "Proud", funny: "Funny", thanks: "Thank you" };

export const PLATFORMS = ["linkedin", "whatsapp", "x", "instagram"] as const;
export type Platform = (typeof PLATFORMS)[number];

/** English, the person's language in its own script, or both mixed the way people text. */
export const VOICES = ["english", "native", "mixed"] as const;
export type Voice = (typeof VOICES)[number];

/** Mixed posts read well in Hinglish. In Tamil they came out garbled, and the rest are untested. */
export const voicesFor = (language: LanguageCode): readonly Voice[] => (language === "hi-IN" ? VOICES : ["english", "native"]);

export interface PostText extends Record<Platform, string> {
  /** The big words on the picture. */
  headline: string;
  /** One short line under them. */
  detail: string;
}

export const TEXT_LIMIT: Record<keyof PostText, number> = {
  headline: 90, detail: 140, linkedin: 2000, whatsapp: 600, x: 250, instagram: 1000,
};

/** Most a person can say or type in one answer. */
export const ANSWER_LIMIT = 1500;

/** Ends at a full stop where it can, and never in the middle of a word. */
export function shorten(text: string, limit: number): string {
  if (lengthOnX(text) <= limit) return text.trim();
  const start = [...text.trim()].slice(0, Math.max(0, limit - 1)).join("");
  const sentences = start.match(/^[\s\S]*[.!?।](?=\s|$)/)?.[0] ?? "";
  if (sentences.length > start.length * 0.4) return sentences.trim();
  return `${start.replace(/\s+\S*$/, "").trimEnd()}…`;
}

/** Adds the event's own hashtag and handles, and makes room for them on X. */
export function withTags(platform: Platform, text: string, tags: string): string {
  if (!tags || text.includes(tags)) return platform === "x" ? shorten(text, X_LIMIT) : text;
  if (platform === "x") return `${shorten(text, X_LIMIT - lengthOnX(tags) - 1)} ${tags}`;
  return platform === "whatsapp" ? `${text} ${tags}` : `${text}\n\n${tags}`;
}

const READY: Record<Angle, { headline: string; opening: (event: string) => string }> = {
  story: { headline: "Here’s what happened.", opening: (event) => `Here’s what happened at ${event}.` },
  proud: { headline: "We made this.", opening: (event) => `This is what I did at ${event}.` },
  funny: { headline: "You had to be there.", opening: (event) => `${event}, in my own words.` },
  thanks: { headline: "Thank you!", opening: (event) => `Thank you, ${event}.` },
};

/** Posts made from the person's own words, for when Sarvam can't write them. */
export function readyPost(angle: Angle, event: string, said: string[]): PostText {
  const own = said.map((answer) => answer.trim()).filter(Boolean).join("\n\n");
  const { headline, opening } = READY[angle];
  const first = opening(event.trim() || "the event");
  const long = [first, own].filter(Boolean).join("\n\n");
  const short = [first, own.replace(/\s+/g, " ")].filter(Boolean).join(" ");
  return {
    headline,
    detail: shorten(own.match(/^[^\n]*?[.!?।](?=\s|$)/)?.[0] ?? own.split("\n")[0], TEXT_LIMIT.detail),
    linkedin: shorten(long, TEXT_LIMIT.linkedin),
    whatsapp: shorten(short, TEXT_LIMIT.whatsapp),
    x: shorten(short, TEXT_LIMIT.x),
    instagram: shorten(long, TEXT_LIMIT.instagram),
  };
}
