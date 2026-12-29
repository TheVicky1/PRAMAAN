/**
 * Automatic check for the Agnipariksha steps: did the model produce the
 * owner's own spelling? Exact on purpose. "Kartik" is not "Karthik" to the
 * person who owns the name. Only case, punctuation, spacing and invisible
 * joiners are ignored.
 */

/**
 * Malayalam's final letters (chillu) can be stored as one letter or as letter +
 * virama + joiner. Both look the same, so both become the one letter.
 */
const CHILLU: Record<string, string> = { ണ: "ൺ", ന: "ൻ", ര: "ർ", ല: "ൽ", ള: "ൾ", ക: "ൿ" };

function words(text: string): string[] {
  return text
    .normalize("NFC")
    .replace(/([ണനരലളക])\u0d4d\u200d/g, (_, letter: string) => CHILLU[letter])
    .replace(/[\u200b-\u200d\u2060\ufeff]/g, "")
    .toLowerCase()
    .split(/[^\p{L}\p{M}\p{N}]+/u)
    .filter(Boolean);
}

/** True when both texts are the same name, ignoring spaces and punctuation. */
export function sameName(a: string, b: string): boolean {
  const left = words(a).join("");
  return left !== "" && left === words(b).join("");
}

/**
 * True when `name` appears in `sentence` as whole words. "Ram Kumar" matches
 * "Ramkumar", but "Ram" does not match inside "Ramesh".
 */
export function containsName(sentence: string, name: string): boolean {
  const target = words(name).join("");
  if (!target) return false;
  const parts = words(sentence);
  for (let start = 0; start < parts.length; start++) {
    let joined = "";
    for (let end = start; end < parts.length && joined.length < target.length; end++) {
      joined += parts[end];
      if (joined === target) return true;
    }
  }
  return false;
}
