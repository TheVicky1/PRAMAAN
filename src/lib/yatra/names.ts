import { sameName } from "@/lib/agnipariksha/match";

export const MAX_NAME_LENGTH = 60;

/** The name as we send it on, or null if it is not a name in English letters. */
export function cleanName(raw: string): string | null {
  const name = raw.normalize("NFKC").replace(/[‘’`]/g, "'").replace(/\s+/g, " ").trim();
  if (name.length < 2 || name.length > MAX_NAME_LENGTH) return null;
  return /^\p{Script=Latin}[\p{Script=Latin}\p{M} .'-]*$/u.test(name) ? name : null;
}

/**
 * Sarvam's English spelling, made safe to send to the next stop. Only stray
 * punctuation and digits are dropped. Anything else that is not a name in
 * English letters gives null, so half a name never passes as a whole one.
 */
export function tidySpelling(raw: string): string | null {
  return cleanName(raw.replace(/[^\p{L}\p{M} .'‘’`-]/gu, " ").replace(/^[^\p{L}]+/u, ""));
}

/** Different spellings in the order they appeared, starting with the owner's own. */
export function distinctSpellings(start: string, spellings: string[]): string[] {
  const found = [start];
  for (const spelling of spellings) {
    if (!found.some((seen) => sameName(seen, spelling))) found.push(spelling);
  }
  return found;
}

/** Positions of the stops where the spelling became different from the one that arrived. */
export function changedStops(start: string, spellings: string[]): number[] {
  return spellings.flatMap((spelling, index) =>
    sameName(index === 0 ? start : spellings[index - 1], spelling) ? [] : [index]
  );
}
