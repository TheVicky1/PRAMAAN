import type { LanguageCode } from "@/types/pramaan";

/** A name of someone or something in the story: a teammate, a college, a place or an app. */
export interface SpokenName {
  /** Exactly as it stands in the story, so a correction can take its place. */
  heard: string;
  /** How it will be spelled in English letters. Empty when only the person's own script is known. */
  english: string;
}

export const MAX_NAMES = 6;
export const NAME_LIMIT = 60;

const escaped = (name: string) => name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Finds it as a whole word. "Ravi" is not in "Ravindra", and "रवि" is not in "रविवार". */
const whole = (name: string) => new RegExp(`(?<![\\p{L}\\p{M}\\p{N}])${escaped(name)}(?![\\p{L}\\p{M}\\p{N}])`, "gu");

export const isIn = (story: string, name: string) => name !== "" && whole(name).test(story);

/**
 * The name as it stands in the story, or null. Many languages join an ending to
 * it: "கவிதா" stands there as "கவிதாவும்". Hindi and Punjabi don't, so there a
 * longer word is another word.
 */
export function asWritten(story: string, name: string, languageCode: LanguageCode): string | null {
  if (isIn(story, name)) return name;
  if ([...name].length < 3 || languageCode === "hi-IN" || languageCode === "pa-IN") return null;
  return new RegExp(`(?<![\\p{L}\\p{M}\\p{N}])${escaped(name)}[\\p{L}\\p{M}]+`, "u").exec(story)?.[0] ?? null;
}

/** Family words that Sarvam sometimes takes for a name. */
const FAMILY = /^(dadi|dada|nani|nana|maa|mummy|mom|papa|dad|amma|appa|paati|thatha|ajji|ajja|bhai|bhaiya|didi)$/i;
export const isFamily = (name: string) => FAMILY.test(name);

export const isEnglish = (name: string) => /\p{Script=Latin}/u.test(name) && !/[\u0900-\u0d7f]/.test(name);

/** Puts the right name in the story, everywhere it was heard wrong. */
export function fixName(story: string, names: SpokenName[], heard: string, typed: string): { story: string; names: SpokenName[] } {
  const right = [...typed.replace(/\s+/g, " ").trim()].slice(0, NAME_LIMIT).join("");
  const old = names.find((name) => name.heard === heard);
  if (!old || !right || right === (old.english || heard)) return { story, names };
  return {
    // A function, because "$&" in a typed name must stay as it is.
    story: story.replace(whole(heard), () => right),
    // Two names can turn out to be the same one.
    names: names.filter((name) => name === old || name.heard !== right).map((name) => (name === old ? { heard: right, english: isEnglish(right) ? right : "" } : name)),
  };
}

/** The spellings a post must keep: only names that are still in the story. */
export const spellings = (story: string, names: SpokenName[]) => [...new Set(names.filter(({ heard, english }) => english && isIn(story, heard)).map(({ english }) => english))];

/**
 * The person's own name as a spelling to keep, only when their story has it.
 * Given a name that nobody said, the writer takes it for one more person.
 */
export function ownSpelling(story: string, english: string, native: string): string[] {
  const mine = english.trim();
  const said = isIn(story.toLowerCase(), mine.toLowerCase()) || isIn(story, native.trim());
  return said && isEnglish(mine) && mine.length <= NAME_LIMIT ? [mine] : [];
}
