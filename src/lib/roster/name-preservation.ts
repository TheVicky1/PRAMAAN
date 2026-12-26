// Name-preservation check for dictated rosters. The raw speech recognition
// transcript is the reference. A name that the cleaned text or the model
// changed is put back to the raw spelling and flagged for the organiser.

export interface NameCheckResult {
  /** The name to show in the draft. */
  name: string;
  needsReview: boolean;
  reasons: string[];
}

const MIN_SIMILARITY = 0.6;

/** Case, Unicode form and whitespace are not spelling differences. */
export function normaliseForCompare(value: string): string {
  return value.normalize("NFC").toLowerCase().replace(/\s+/g, " ").trim();
}

/** Words made of letters and combining marks, in their original casing. */
export function tokenise(value: string): string[] {
  return value.normalize("NFC").match(/[\p{L}\p{M}]+/gu) ?? [];
}

export function isLatinScript(value: string): boolean {
  return !/[^\p{Script=Latin}\p{Script=Common}\p{Script=Inherited}]/u.test(value);
}

function editDistance(a: string, b: string): number {
  const s = Array.from(a);
  const t = Array.from(b);
  let previous = t.map((_, i) => i).concat(t.length);
  for (let i = 1; i <= s.length; i++) {
    const current = [i];
    for (let j = 1; j <= t.length; j++) {
      current[j] = Math.min(
        previous[j] + 1,
        current[j - 1] + 1,
        previous[j - 1] + (s[i - 1] === t[j - 1] ? 0 : 1)
      );
    }
    previous = current;
  }
  return previous[t.length];
}

export function similarity(a: string, b: string): number {
  const x = normaliseForCompare(a);
  const y = normaliseForCompare(b);
  if (x === y) return 1;
  const longest = Math.max(Array.from(x).length, Array.from(y).length);
  return longest === 0 ? 0 : 1 - editDistance(x, y) / longest;
}

/**
 * The run of `haystack` tokens that equals `needle` when case is ignored, or
 * null. A run with the same casing as `needle` wins over one that differs.
 */
function findSequence(haystack: string[], needle: string[]): string[] | null {
  if (needle.length === 0) return null;
  const h = haystack.map(normaliseForCompare);
  const n = needle.map(normaliseForCompare);
  let caseInsensitive: string[] | null = null;
  for (let i = 0; i + n.length <= h.length; i++) {
    if (!n.every((token, j) => h[i + j] === token)) continue;
    const window = haystack.slice(i, i + n.length);
    if (window.every((token, j) => token === needle[j])) return window;
    caseInsensitive ??= window;
  }
  return caseInsensitive;
}

function isLowerCase(token: string): boolean {
  return token === token.toLowerCase();
}

/**
 * Swaps the words of `name` for `words`, in order, and leaves what sits
 * between them (spaces, apostrophes, hyphens) as it was: "D'costa" with
 * ["D", "Costa"] gives "D'Costa".
 */
function replaceWords(name: string, words: string[]): string {
  let index = 0;
  return name.replace(/[\p{L}\p{M}]+/gu, (word) => words[index++] ?? word);
}

/** Best run of raw tokens for the name, or null when one token has no match. */
function closestRawWindow(nameTokens: string[], rawTokens: string[]): string[] | null {
  let best: string[] | null = null;
  let bestScore = 0;
  for (let i = 0; i + nameTokens.length <= rawTokens.length; i++) {
    const window = rawTokens.slice(i, i + nameTokens.length);
    const scores = window.map((token, j) => similarity(token, nameTokens[j]));
    if (scores.some((score) => score < MIN_SIMILARITY)) continue;
    const total = scores.reduce((sum, score) => sum + score, 0);
    if (total > bestScore) {
      best = window;
      bestScore = total;
    }
  }
  return best;
}

/** Keeps the raw letters. Only copies a leading capital the name already had. */
function withCasingOf(rawToken: string, nameToken: string): string {
  const startsUpper = /^\p{Lu}/u.test(nameToken);
  if (startsUpper && isLowerCase(rawToken)) {
    const [first, ...rest] = Array.from(rawToken);
    return first.toUpperCase() + rest.join("");
  }
  return rawToken;
}

/**
 * Checks one name from the model against the raw transcript.
 * - In the raw transcript: kept as is. If only the capitalisation differs and
 *   the raw word has capitals of its own (raw "DeSouza", model "Desouza"), the
 *   raw casing wins and the row is flagged. An all lower case raw word, as
 *   speech recognition often writes, takes the model's capitalisation.
 * - Not in the raw transcript but close to a raw spelling: the raw spelling
 *   wins and the row is flagged. The reason says whether the cleaned text or
 *   the model made the change.
 * - Not traceable at all: kept, and flagged so a person checks it.
 */
export function checkNameAgainstTranscript(
  modelName: string,
  rawTranscript: string,
  cleanedText: string
): NameCheckResult {
  const name = modelName.normalize("NFC").replace(/\s+/g, " ").trim();
  const nameTokens = tokenise(name);
  const rawTokens = tokenise(rawTranscript);

  if (nameTokens.length === 0) {
    return { name, needsReview: true, reasons: ["The name is empty."] };
  }
  const rawMatch = findSequence(rawTokens, nameTokens);
  if (rawMatch) {
    const recased = rawMatch.some(
      (rawToken, i) => rawToken !== nameTokens[i] && !isLowerCase(rawToken)
    );
    if (!recased) {
      return { name, needsReview: false, reasons: [] };
    }
    const rawName = replaceWords(
      name,
      rawMatch.map((rawToken, i) => (isLowerCase(rawToken) ? nameTokens[i] : rawToken))
    );
    return {
      name: rawName,
      needsReview: true,
      reasons: [
        `The capitalisation of "${name}" differs from the raw transcript. Kept the raw "${rawName}".`,
      ],
    };
  }

  const changedBy = findSequence(tokenise(cleanedText), nameTokens)
    ? "The cleaned text"
    : "The model";
  const rawWindow = closestRawWindow(nameTokens, rawTokens);
  if (!rawWindow) {
    return {
      name,
      needsReview: true,
      reasons: [`"${name}" was not found in the raw transcript. Check it by hand.`],
    };
  }

  const rawName = replaceWords(
    name,
    rawWindow.map((token, i) => withCasingOf(token, nameTokens[i]))
  );
  return {
    name: rawName,
    needsReview: true,
    reasons: [
      `${changedBy} changed "${rawName}" to "${name}". Kept the raw spelling "${rawName}".`,
    ],
  };
}
