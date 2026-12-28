// What a volunteer is asked for. Shared by the form and the route that saves it.

import { isEntirelyInScript, scriptNameOf } from "@/lib/intake/doc-fields";
import type { AgniparikshaItemType, LanguageCode } from "@/types/pramaan";

export const VOLUNTEER_ITEMS = [
  { slot: "full_name", itemType: "own_name", title: "Your full name" },
  { slot: "first_name", itemType: "own_name", title: "Your first name" },
  { slot: "surname", itemType: "surname", title: "Your surname" },
  { slot: "mother", itemType: "parent_name", title: "Your mother's name" },
  { slot: "father", itemType: "parent_name", title: "Your father's name" },
  { slot: "hometown", itemType: "hometown", title: "Your home town or village" },
  { slot: "district", itemType: "hometown", title: "Your home district" },
  { slot: "college", itemType: "college", title: "Your college" },
  { slot: "school", itemType: "college", title: "Your school" },
  { slot: "area", itemType: "address", title: "The area you live in" },
  { slot: "street", itemType: "address", title: "Your street" },
  { slot: "city", itemType: "address", title: "The city you live in" },
] as const satisfies readonly { slot: string; itemType: AgniparikshaItemType; title: string }[];

export type ItemSlot = (typeof VOLUNTEER_ITEMS)[number]["slot"];

export const SLOTS = VOLUNTEER_ITEMS.map((item) => item.slot) as [ItemSlot, ...ItemSlot[]];

/** The only one that can't be skipped. */
export const REQUIRED_SLOT: ItemSlot = "full_name";

export const MAX_NAME_LENGTH = 120;
export const MAX_CLIP_BYTES = 1024 * 1024;
/** All recordings of one person together. Twelve full 15 second clips are about 1.5 MB. */
export const MAX_TOTAL_CLIP_BYTES = 2 * 1024 * 1024;

/** A house number is fine to say, a PIN code or phone number is not. Spaces and dashes don't hide one. */
const hasLongNumber = (text: string) => /\p{Nd}{4}/u.test(text.replace(/(?<=\p{Nd})[\s-]+(?=\p{Nd})/gu, ""));

/** What is wrong with the two spellings, or null. */
export function spellingProblem(expectedEn: string, expectedNative: string, languageCode: LanguageCode): string | null {
  const letters = expectedEn.match(/\p{L}/gu) ?? [];
  if (letters.length === 0 || !letters.every((letter) => /\p{Script=Latin}/u.test(letter))) {
    return "Write the first box in English letters.";
  }
  if (!isEntirelyInScript(expectedNative, languageCode)) {
    return `Write the second box in ${scriptNameOf(languageCode)} script.`;
  }
  if (hasLongNumber(expectedEn) || hasLongNumber(expectedNative)) {
    return "Leave out PIN codes, phone numbers and other long numbers.";
  }
  return null;
}
