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
/** Words this short are never swapped for a merely similar word. */
const SHORT_WORD_LETTERS = 4;
export const MAX_NAME_CHARS = 200;

/**
 * Words that sit around names in a dictated roster and are not part of one.
 * A neighbour from this list does not make a name look cut short, and a
 * "name" made only of these words is flagged. The event's field names are
 * added to it per request.
 */
export const ROSTER_STOP_WORDS: readonly string[] = [
  "a", "an", "and", "are", "as", "at", "also", "for", "from", "in", "is", "of",
  "or", "the", "to", "with", "add", "added", "include", "please", "plus",
  "mentor", "mentors", "judge", "judges", "volunteer", "volunteers",
  "participant", "participants", "speaker", "speakers", "organiser",
  "organisers", "organizer", "organizers", "student", "students", "guest",
  "guests", "coordinator", "coordinators", "member", "members", "team",
  "role", "name", "names", "college", "university", "school", "department",
  "और", "से", "व", "एवं", "तथा", "जोड़ो", "जोड़ें", "मेंटर", "जज",
];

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

interface RawText {
  tokens: string[];
  /** Lower-cased tokens, same positions. */
  keys: string[];
  /** True when `, . ; :`, a danda or a line break sits just before the token. */
  breakBefore: boolean[];
}

function readRaw(text: string): RawText {
  const source = text.normalize("NFC");
  const raw: RawText = { tokens: [], keys: [], breakBefore: [] };
  let previousEnd = 0;
  for (const match of source.matchAll(/[\p{L}\p{M}]+/gu)) {
    const gap = source.slice(previousEnd, match.index);
    raw.tokens.push(match[0]);
    raw.keys.push(normaliseForCompare(match[0]));
    raw.breakBefore.push(/[,.;:\n\r।॥]/.test(gap));
    previousEnd = match.index + match[0].length;
  }
  return raw;
}

/** A run of raw tokens: [start, end). */
type Span = [number, number];

/** Runs of `length` tokens that do not cross punctuation or a line break. */
function* windows(raw: RawText, length: number): Generator<number> {
  if (length <= 0) return;
  for (let start = 0; start + length <= raw.tokens.length; start++) {
    let crosses = false;
    for (let i = start + 1; i < start + length; i++) {
      if (raw.breakBefore[i]) crosses = true;
    }
    if (!crosses) yield start;
  }
}

/** The run that equals the name when case is ignored. Same casing wins. */
function findExact(raw: RawText, nameTokens: string[]): Span | null {
  const keys = nameTokens.map(normaliseForCompare);
  let caseInsensitive: Span | null = null;
  for (const start of windows(raw, keys.length)) {
    if (!keys.every((key, j) => raw.keys[start + j] === key)) continue;
    const span: Span = [start, start + keys.length];
    if (nameTokens.every((token, j) => raw.tokens[start + j] === token)) return span;
    caseInsensitive ??= span;
  }
  return caseInsensitive;
}

/**
 * The run of one word more or one word fewer whose letters, written without
 * spaces, are the name's letters: model "DeSouza" for raw "de souza".
 */
function findJoined(raw: RawText, nameTokens: string[]): Span | null {
  const joined = nameTokens.map(normaliseForCompare).join("");
  for (const length of [nameTokens.length + 1, nameTokens.length - 1]) {
    for (const start of windows(raw, length)) {
      if (raw.keys.slice(start, start + length).join("") === joined) {
        return [start, start + length];
      }
    }
  }
  return null;
}

function letters(word: string): number {
  return Array.from(word).length;
}

/** Best same-length run where every word is close. Short words must be equal. */
function findSimilar(raw: RawText, nameTokens: string[]): Span | null {
  let best: Span | null = null;
  let bestScore = 0;
  for (const start of windows(raw, nameTokens.length)) {
    let total = 0;
    let ok = true;
    for (let j = 0; j < nameTokens.length && ok; j++) {
      const rawToken = raw.tokens[start + j];
      const score = similarity(rawToken, nameTokens[j]);
      const short =
        Math.min(letters(rawToken), letters(nameTokens[j])) <= SHORT_WORD_LETTERS;
      if (score < MIN_SIMILARITY || (short && score < 1)) ok = false;
      total += score;
    }
    if (ok && total > bestScore) {
      best = [start, start + nameTokens.length];
      bestScore = total;
    }
  }
  return best;
}

function isLowerCase(token: string): boolean {
  return token === token.toLowerCase();
}

function capitalised(word: string): string {
  const [first, ...rest] = Array.from(word);
  return first.toUpperCase() + rest.join("");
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

function capName(value: string): string {
  const name = value.normalize("NFC").replace(/\s+/g, " ").trim();
  return Array.from(name).slice(0, MAX_NAME_CHARS).join("").trim();
}

function stopSet(extra: string[] = []): Set<string> {
  const set = new Set(ROSTER_STOP_WORDS.map(normaliseForCompare));
  for (const text of extra) {
    for (const token of tokenise(text)) set.add(normaliseForCompare(token));
  }
  return set;
}

interface Matched extends NameCheckResult {
  span: Span | null;
}

function matchName(
  modelName: string,
  raw: RawText,
  cleanedText: string,
  stop: Set<string>
): Matched {
  const name = capName(modelName);
  const nameTokens = tokenise(name);
  if (nameTokens.length === 0) {
    return { name, needsReview: true, reasons: ["The name is empty."], span: null };
  }

  const reasons: string[] = [];
  if (nameTokens.every((token) => stop.has(normaliseForCompare(token)))) {
    reasons.push(`"${name}" looks like a role or a filler word, not a name.`);
  }

  const exact = findExact(raw, nameTokens);
  if (exact) {
    const rawTokens = raw.tokens.slice(exact[0], exact[1]);
    const recased = rawTokens.some(
      (rawToken, i) => rawToken !== nameTokens[i] && !isLowerCase(rawToken)
    );
    if (!recased) {
      return { name, needsReview: reasons.length > 0, reasons, span: exact };
    }
    const rawName = replaceWords(
      name,
      rawTokens.map((rawToken, i) => (isLowerCase(rawToken) ? nameTokens[i] : rawToken))
    );
    reasons.push(
      `The capitalisation of "${name}" differs from the raw transcript. Kept the raw "${rawName}".`
    );
    return { name: rawName, needsReview: true, reasons, span: exact };
  }

  const joined = findJoined(raw, nameTokens);
  if (joined) {
    const rawTokens = raw.tokens.slice(joined[0], joined[1]);
    const startsUpper = /^\p{Lu}/u.test(nameTokens[0]);
    const rawName = rawTokens
      .map((token) => (startsUpper && isLowerCase(token) ? capitalised(token) : token))
      .join(" ");
    reasons.push(
      `The model wrote "${name}" where the raw transcript has "${rawTokens.join(" ")}". Kept the raw words.`
    );
    return { name: rawName, needsReview: true, reasons, span: joined };
  }

  const similar = findSimilar(raw, nameTokens);
  if (similar) {
    const changedBy = findExact(readRaw(cleanedText), nameTokens)
      ? "The cleaned text"
      : "The model";
    const rawName = replaceWords(
      name,
      raw.tokens.slice(similar[0], similar[1]).map((token, i) =>
        /^\p{Lu}/u.test(nameTokens[i]) && isLowerCase(token) ? capitalised(token) : token
      )
    );
    reasons.push(
      `${changedBy} changed "${rawName}" to "${name}". Kept the raw spelling "${rawName}".`
    );
    return { name: rawName, needsReview: true, reasons, span: similar };
  }

  // Nothing in the transcript is close enough to swap in. The name stays as
  // the model wrote it, and the reason says only that.
  reasons.push(`"${name}" was not found in the raw transcript. Check it by hand.`);
  return { name, needsReview: true, reasons, span: null };
}

/**
 * Checks one name from the model against the raw transcript.
 * - In the raw transcript, inside one punctuation-free run: kept as is. If
 *   only the capitalisation differs and the raw word has capitals of its own
 *   (raw "DeSouza", model "Desouza"), the raw casing wins and the row is
 *   flagged. An all lower case raw word takes the model's capitalisation.
 * - The same letters split or merged differently (model "DeSouza", raw
 *   "de souza"): the raw words are kept and the row is flagged.
 * - Close to a raw spelling: the raw spelling wins and the row is flagged.
 *   Words of four letters or fewer are never swapped this way.
 * - Not traceable: kept unchanged and flagged so a person checks it.
 * - Made only of filler or role words: flagged.
 */
export function checkNameAgainstTranscript(
  modelName: string,
  rawTranscript: string,
  cleanedText: string,
  extraStopWords: string[] = []
): NameCheckResult {
  const { name, needsReview, reasons } = matchName(
    modelName,
    readRaw(rawTranscript),
    cleanedText,
    stopSet(extraStopWords)
  );
  return { name, needsReview, reasons };
}

/**
 * Checks all names of one roster together. On top of the single-name check,
 * it looks at the word just before and just after each name in the raw
 * transcript (unless punctuation separates them). A neighbour that belongs to
 * another row's name, or that no row accounts for, means the name may have
 * been cut short or split, so the row is flagged.
 *
 * `claimedTexts` are the roles and field values of the rows: their words are
 * accounted for. `extraStopWords` are the event's field names.
 */
export function checkRosterNames(
  modelNames: string[],
  rawTranscript: string,
  cleanedText: string,
  options: { claimedTexts?: string[]; extraStopWords?: string[] } = {}
): NameCheckResult[] {
  const raw = readRaw(rawTranscript);
  const stop = stopSet(options.extraStopWords);
  const matched = modelNames.map((name) => matchName(name, raw, cleanedText, stop));

  const claimed = new Set<string>();
  for (const text of options.claimedTexts ?? []) {
    for (const token of tokenise(text)) claimed.add(normaliseForCompare(token));
  }
  const inAName = new Array<boolean>(raw.tokens.length).fill(false);
  for (const row of matched) {
    if (row.span) {
      for (let i = row.span[0]; i < row.span[1]; i++) inAName[i] = true;
    } else {
      // A name with no place in the transcript still accounts for its words.
      for (const token of tokenise(row.name)) claimed.add(normaliseForCompare(token));
    }
  }

  return matched.map(({ name, needsReview, reasons, span }) => {
    const result: NameCheckResult = { name, needsReview, reasons: [...reasons] };
    if (!span) return result;
    const neighbours: number[] = [];
    if (span[1] < raw.tokens.length && !raw.breakBefore[span[1]]) neighbours.push(span[1]);
    if (span[0] > 0 && !raw.breakBefore[span[0]]) neighbours.push(span[0] - 1);
    for (const index of neighbours) {
      const key = raw.keys[index];
      if (stop.has(key)) continue;
      if (!inAName[index] && claimed.has(key)) continue;
      result.needsReview = true;
      result.reasons.push(
        `The transcript has "${raw.tokens[index]}" next to this name. Check the name is complete.`
      );
    }
    return result;
  });
}
