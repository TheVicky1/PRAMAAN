// Voice intake and voice correction pipelines for the participant flow.
// Sarvam and database calls come in through `VoiceDeps` so the logic can be
// tested without a network or a database.

import { dbQuery } from "@/lib/db/pool";
import {
  chatComplete,
  structureFieldsFromSpeech,
  synthesizeSpeech,
  transcribeSpeech,
  translateText,
  transliterateName,
} from "@/lib/sarvam";
import {
  LANGUAGE_BY_CODE,
  type LanguageCode,
  type VoiceCorrectResponse,
  type VoiceIntakeResponse,
} from "@/types/pramaan";
import { afterVoiceCorrection, newDraft, signDraft, signReadBack, type DraftPayload } from "./draft-token";

export type CardDraft = VoiceIntakeResponse["cardDraft"];

export interface VoiceDeps {
  transcribeSpeech: typeof transcribeSpeech;
  structureFieldsFromSpeech: typeof structureFieldsFromSpeech;
  transliterateName: typeof transliterateName;
  translateText: typeof translateText;
  synthesizeSpeech: typeof synthesizeSpeech;
  chatComplete: typeof chatComplete;
  dbQuery: typeof dbQuery;
}

export const defaultVoiceDeps: VoiceDeps = {
  transcribeSpeech,
  structureFieldsFromSpeech,
  transliterateName,
  translateText,
  synthesizeSpeech,
  chatComplete,
  dbQuery,
};

/** An error the route turns into an `ApiErrorResponse` with this status. */
export class IntakeError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string
  ) {
    super(message);
    this.name = "IntakeError";
  }
}

export interface AudioInput {
  buffer: Buffer;
  filename: string;
  mimeType: string;
}

/** Bulbul accepts 2,500 characters. Stay a little under it. */
export const READ_BACK_MAX_CHARS = 2400;
const MAX_FIELD_VALUE_CHARS = 200;
/** Mayura translate takes 1,000 characters. Each piece stays well under it. */
const TRANSLATE_PIECE_MAX_CHARS = 900;
const MAX_CAPTION_BODY_CHARS = 240;
export const MAX_FOLLOW_UP_CHARS = 300;
/** How alike two romanised names must be to count as the same name. */
const NAME_MATCH_MIN = 0.6;
const NAME_WORD_MATCH_MIN = 0.7;

// ---------- pure helpers ----------

export function isNameField(field: string): boolean {
  return /^(full[\s_-]?)?name(en)?$/i.test(field.trim());
}

function clean(value: unknown): string {
  return typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "";
}

/** `clean` plus NFC, so the same letters compare equal however they were typed. */
function norm(value: unknown): string {
  return clean(value).normalize("NFC");
}

const graphemes = new Intl.Segmenter(undefined, { granularity: "grapheme" });

/**
 * Shortens text to at most `maxChars` UTF-16 units without cutting through a
 * letter and its marks, or through a surrogate pair.
 */
export function cutGraphemes(text: string, maxChars: number): string {
  if (text.length <= maxChars) return text;
  let out = "";
  for (const { segment } of graphemes.segment(text)) {
    if (out.length + segment.length > maxChars) break;
    out += segment;
  }
  return out;
}

export function hasLatinLetter(text: string): boolean {
  return /\p{Script=Latin}/u.test(text);
}

/**
 * Keeps only the event's own fields and works out what is still missing on
 * the server, so the answer does not depend on the model's own list.
 */
export function normaliseStructured(
  result: { fullNameEn: string; fields: Record<string, string> },
  requiredFields: string[]
): { fullNameEn: string; fields: Record<string, string>; missingFields: string[] } {
  const canonical = new Map<string, string>();
  for (const field of requiredFields) {
    if (!isNameField(field)) canonical.set(field.trim().toLowerCase(), field);
  }

  let fullNameEn = clean(result.fullNameEn);
  const fields: Record<string, string> = {};
  for (const [key, raw] of Object.entries(result.fields ?? {})) {
    const value = cutGraphemes(clean(raw), MAX_FIELD_VALUE_CHARS);
    if (!value) continue;
    if (isNameField(key)) {
      if (!fullNameEn) fullNameEn = value;
      continue;
    }
    const target = canonical.get(key.trim().toLowerCase());
    if (target) fields[target] = value;
  }

  const missingFields: string[] = [];
  if (!fullNameEn) missingFields.push(requiredFields.find(isNameField) ?? "name");
  for (const field of canonical.values()) {
    if (!fields[field]) missingFields.push(field);
  }
  return { fullNameEn, fields, missingFields };
}

export interface ReadBackParts {
  lead: string;
  tail: string;
  /** Translated "in English it is written" plus the English name. Optional. */
  english?: string;
}

const RELATIONS: Record<string, string> = { d: "daughter of", s: "son of", w: "wife of" };

/**
 * Writes out the short forms that Indian letters and ID cards use. Translate
 * reads "W/o Dheeraj" as "without Dheeraj", and can turn "D/o" into "son of".
 * See docs/Mahak/break-test. "w/o" in small letters often does mean without,
 * so it is left alone.
 */
export function writeOutRelations(text: string): string {
  return text.replace(
    /(?<![\p{L}\p{N}/])([DdSsW])\s?\/\s?[Oo][.:]*\s*(?=(\p{L}))/gu,
    (match, letter: string, next: string) =>
      letter === "W" && /\p{Ll}/u.test(next) ? match : `${RELATIONS[letter.toLowerCase()]} `
  );
}

/**
 * "O-" in a blood group field becomes "O negative". Both voices leave the
 * minus out, so "O-" was heard as "O". See docs/Mahak/break-test. Other fields
 * are left alone, because "B-" can also be a grade.
 */
export function writeOutBloodGroup(key: string, value: string): string {
  if (!/blood/i.test(key)) return value;
  return value.replace(/^\s*(A[12]?B?|B|O)\s*(?:RhD?)?\s*\(?\s*[-\u2010-\u2015\u2212]\s*(?:ve\.?)?\s*\)?\s*$/i, (_, group: string) => `${group.toUpperCase()} negative`);
}

/**
 * English read-back. The name is never part of this text. The tail is a list
 * of short sentences (one per field, then the closing line) so that each one
 * fits a single translate call.
 */
export function readBackTemplateEn(fields: Record<string, string>): { lead: string; tail: string[] } {
  const details = Object.entries(fields).map(([key, value]) =>
    cutGraphemes(writeOutRelations(`${key}: ${writeOutBloodGroup(key, value)}.`), TRANSLATE_PIECE_MAX_CHARS)
  );
  return {
    lead: "Please listen and check your card. Name:",
    tail: [...details, "If anything is wrong, say the correction."],
  };
}

/** Joins short sentences into as few pieces as fit under the translate limit. */
export function chunkSentences(sentences: string[], maxChars: number = TRANSLATE_PIECE_MAX_CHARS): string[] {
  const chunks: string[] = [];
  for (const sentence of sentences) {
    const last = chunks[chunks.length - 1];
    if (last !== undefined && last.length + 1 + sentence.length <= maxChars) {
      chunks[chunks.length - 1] = `${last} ${sentence}`;
    } else {
      chunks.push(sentence);
    }
  }
  return chunks;
}

/**
 * Puts the name between the translated parts, untouched. Order: lead, name,
 * English spelling, fields, follow-up. If the text is too long for TTS, the
 * field part is shortened first, then the follow-up. The lead and both names
 * always stay whole.
 */
export function composeReadBack(
  parts: ReadBackParts,
  name: string,
  extra: string | null = null,
  maxChars: number = READ_BACK_MAX_CHARS
): string {
  const join = (pieces: string[]) =>
    pieces
      .map((piece) => piece.trim())
      .filter(Boolean)
      .join(" ");
  const head = join([parts.lead, `${name}.`, parts.english ?? ""]);
  const followUp = cutGraphemes((extra ?? "").trim(), Math.max(0, maxChars - head.length - 1));
  const room = maxChars - head.length - (followUp ? followUp.length + 1 : 0) - 1;
  const tail = cutGraphemes(parts.tail.trim(), Math.max(0, room));
  return cutGraphemes(join([head, tail, followUp]), maxChars);
}

export interface PronunciationFixRow {
  original_name: string;
  accepted_respelling: string;
}

/** Lower-cased full names and single words to look up in pronunciation_fixes. */
export function nameLookupKeys(fullNameEn: string, fullNameNative: string): string[] {
  const keys = new Set<string>();
  for (const name of [fullNameEn, fullNameNative]) {
    const lowered = clean(name).toLowerCase();
    if (!lowered) continue;
    keys.add(lowered);
    for (const word of lowered.split(" ")) keys.add(word);
  }
  return [...keys];
}

/**
 * "ASHA RANI" becomes "Asha Rani", for audio only. The voices spell out or
 * change some names in capitals. Words that look like initials stay as they
 * are: two letters, no vowel, or three letters that end like "AKS".
 */
export function easeCapitals(name: string): string {
  return name.replace(/(?<!\p{L})(?=\p{Lu}*[AEIOUY])(?!\p{Lu}[^AEIOUY][^AEIOUYH](?!\p{L}))\p{Lu}{3,}(?!\p{L})/gu, (word) => word[0] + word.slice(1).toLowerCase());
}

/**
 * The name as it should be sent to TTS. A fix for the whole name wins. A fix
 * for one word (a surname, say) replaces only that word. Used for audio only.
 */
export function spokenName(
  fullNameEn: string,
  fullNameNative: string,
  fixes: PronunciationFixRow[]
): string {
  const en = clean(fullNameEn);
  const native = clean(fullNameNative) || en;
  const byName = new Map<string, string>();
  for (const fix of fixes) {
    const key = clean(fix.original_name).toLowerCase();
    const respelling = clean(fix.accepted_respelling);
    if (key && respelling && !byName.has(key)) byName.set(key, respelling);
  }
  const whole = byName.get(native.toLowerCase()) ?? byName.get(en.toLowerCase());
  if (whole) return whole;

  const nativeWords = native.split(" ");
  const enWords = en.split(" ");
  const aligned = enWords.length === nativeWords.length;
  return nativeWords
    .map(
      (word, i) =>
        byName.get(word.toLowerCase()) ??
        (aligned ? byName.get(enWords[i].toLowerCase()) : undefined) ??
        easeCapitals(word)
    )
    .join(" ");
}

// Unicode script of each language's own writing. A copied name must be
// entirely in the script of the request's language.
const SCRIPT_BY_LANGUAGE: Record<LanguageCode, string> = {
  "hi-IN": "Devanagari",
  "mr-IN": "Devanagari",
  "ta-IN": "Tamil",
  "te-IN": "Telugu",
  "kn-IN": "Kannada",
  "ml-IN": "Malayalam",
  "bn-IN": "Bengali",
  "gu-IN": "Gujarati",
  "pa-IN": "Gurmukhi",
  "od-IN": "Oriya",
};

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\-]/g, "\\$&");
}

/**
 * Checks a name the model says it copied from the transcript. It is used only
 * if all of these hold, otherwise null:
 * - only letters and marks of the language's own script, spaces, dots,
 *   hyphens and zero-width joiners (no digits, no other script);
 * - it is in the transcript letter for letter (compared in NFC, with runs of
 *   spaces collapsed) and is not cut out of the middle of a longer word;
 * - it has as many words as the English name.
 * Whether it is the holder's own name is checked separately, see
 * `namesLooselyMatch`.
 */
export function pickNativeName(
  candidate: string,
  transcript: string,
  fullNameEn: string,
  languageCode: LanguageCode
): string | null {
  const name = norm(norm(candidate).replace(/^["'`\s]+|["'`\s.,।॥]+$/g, ""));
  if (!name) return null;
  const script = SCRIPT_BY_LANGUAGE[languageCode];
  const allowed = new RegExp(`^[\\p{Script=${script}}\\p{M}\\u200c\\u200d .\\-]+$`, "u");
  if (!allowed.test(name) || /\p{N}/u.test(name)) return null;
  if (!new RegExp(`\\p{Script=${script}}`, "u").test(name.replace(/\p{M}/gu, ""))) return null;
  const bounded = new RegExp(`(?<![\\p{L}\\p{M}])${escapeRegExp(name)}(?![\\p{L}\\p{M}])`, "u");
  if (!bounded.test(norm(transcript))) return null;
  if (name.split(" ").length !== clean(fullNameEn).split(" ").length) return null;
  return name;
}

function letters(text: string): string {
  return text.toLowerCase().replace(/[^a-z]/g, "");
}

/** 1 minus the edit distance over the longer length, on lowercase a to z only. */
export function nameSimilarity(a: string, b: string): number {
  const x = letters(a);
  const y = letters(b);
  if (!x || !y) return 0;
  let row = Array.from({ length: y.length + 1 }, (_, j) => j);
  for (let i = 1; i <= x.length; i++) {
    const next = [i];
    for (let j = 1; j <= y.length; j++) {
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (x[i - 1] === y[j - 1] ? 0 : 1));
    }
    row = next;
  }
  return 1 - row[y.length] / Math.max(x.length, y.length);
}

/**
 * True when two romanised names are plausibly the same name with spelling
 * differences. The whole name must be close, and when both have the same
 * number of words each word must be fairly close too, so a relative with the
 * same surname does not pass.
 */
export function namesLooselyMatch(a: string, b: string): boolean {
  if (nameSimilarity(a, b) < NAME_MATCH_MIN) return false;
  const wordsA = clean(a).split(" ");
  const wordsB = clean(b).split(" ");
  if (wordsA.length !== wordsB.length) return true;
  return wordsA.every((word, i) => nameSimilarity(word, wordsB[i]) >= NAME_WORD_MATCH_MIN);
}

export interface EventInfo {
  name: string;
  hashtag: string | null;
  socialHandles: string | null;
  requiredFields: string[];
}

export function fallbackCaptionBody(eventName: string): string {
  return `I just got my verified ${eventName} card on PRAMAAN.`;
}

/** Uses the model's line when it is usable, else a fixed sentence. */
export function captionBody(raw: string, eventName: string): string {
  const body = clean(raw).replace(/^["'`]+|["'`]+$/g, "").replace(/#\S+/g, "").replace(/\s+/g, " ").trim();
  if (!body || body.length > MAX_CAPTION_BODY_CHARS) return fallbackCaptionBody(eventName);
  return body;
}

/** Hashtag and handles are added after translation so they stay as typed. */
export function withTags(body: string, event: Pick<EventInfo, "hashtag" | "socialHandles">): string {
  return [body, clean(event.hashtag), clean(event.socialHandles)].filter(Boolean).join(" ");
}

export interface FieldUpdates {
  fullNameEn?: string;
  fields: Record<string, string>;
}

/**
 * Reads the model's answer to "what did the holder change". Only `fullNameEn`
 * and keys in `allowedFields` survive. Returns null when nothing usable is left.
 */
export function parseFieldUpdates(raw: string, allowedFields: string[]): FieldUpdates | null {
  const match = raw.match(/\{[\s\S]*\}/);
  if (!match) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(match[0]);
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
  const inner = (parsed as { updates?: unknown }).updates;
  if (!inner || typeof inner !== "object" || Array.isArray(inner)) return null;

  const canonical = new Map<string, string>();
  for (const field of allowedFields) {
    if (!isNameField(field)) canonical.set(field.trim().toLowerCase(), field);
  }

  const updates: FieldUpdates = { fields: {} };
  for (const [key, rawValue] of Object.entries(inner)) {
    const value = cutGraphemes(clean(rawValue), MAX_FIELD_VALUE_CHARS);
    if (!value) continue;
    if (isNameField(key)) {
      updates.fullNameEn = value;
      continue;
    }
    const target = canonical.get(key.trim().toLowerCase());
    if (target) updates.fields[target] = value;
  }
  if (!updates.fullNameEn && Object.keys(updates.fields).length === 0) return null;
  return updates;
}

/** The name changes only when the update is a different name, not a respaced copy. */
export function applyFieldUpdates(draft: CardDraft, updates: FieldUpdates): CardDraft {
  const newName = clean(updates.fullNameEn);
  const nameChanged = newName !== "" && newName !== clean(draft.fullNameEn);
  return {
    ...draft,
    fullNameEn: nameChanged ? newName : draft.fullNameEn,
    fields: { ...draft.fields, ...updates.fields },
  };
}

/** Fields of the event that are not the name, in the event's own spelling. */
export function eventFieldNames(requiredFields: string[]): string[] {
  return [...new Set(requiredFields.filter((field) => !isNameField(field)))];
}

/**
 * The draft comes back from the client, so it is not trusted. Keep only the
 * event's own fields, under the event's spelling, with bounded values.
 */
export function sanitiseDraft(draft: CardDraft, requiredFields: string[]): CardDraft {
  const canonical = new Map(eventFieldNames(requiredFields).map((f) => [f.trim().toLowerCase(), f]));
  const fields: Record<string, string> = {};
  for (const [key, raw] of Object.entries(draft.fields)) {
    const target = canonical.get(key.trim().toLowerCase());
    const value = cutGraphemes(clean(raw), MAX_FIELD_VALUE_CHARS);
    if (target && value) fields[target] = value;
  }
  return { ...draft, fields };
}

// ---------- response assembly ----------

// The only place a draft leaves the server. It goes out with its signed copy,
// which is what `/api/cards/confirm` saves.

export function assembleIntakeResponse(
  parts: Omit<VoiceIntakeResponse, "cardDraft" | "draftToken"> & { signed: DraftPayload }
): VoiceIntakeResponse {
  const { signed, ...rest } = parts;
  return { cardDraft: signed.draft, draftToken: signDraft(signed), ...rest };
}

export function assembleCorrectResponse(
  parts: Omit<VoiceCorrectResponse, "updatedDraft" | "draftToken"> & { draft: CardDraft; signed: DraftPayload | null }
): VoiceCorrectResponse {
  const { draft, signed, ...rest } = parts;
  return { updatedDraft: draft, draftToken: signed && signDraft(afterVoiceCorrection(signed, draft)), ...rest };
}

// ---------- steps that call Sarvam or the database ----------

interface EventRow {
  name: string;
  hashtag: string | null;
  social_handles: string | null;
  theme_config: { fields?: unknown } | null;
}

export async function loadEvent(eventId: string, deps: VoiceDeps): Promise<EventInfo> {
  const result = await deps.dbQuery<EventRow>(
    "SELECT name, hashtag, social_handles, theme_config FROM events WHERE id = $1",
    [eventId]
  );
  const row = result.rows[0];
  if (!row) throw new IntakeError("Event not found", 404, "EVENT_NOT_FOUND");
  const raw = row.theme_config?.fields;
  const fields = Array.isArray(raw) ? raw.map((f) => clean(f)).filter(Boolean) : [];
  return {
    name: row.name,
    hashtag: row.hashtag,
    socialHandles: row.social_handles,
    requiredFields: fields.length > 0 ? fields : ["name"],
  };
}

/** Translation for helper sentences. Falls back to English if Mayura fails. */
export async function toNative(text: string, languageCode: LanguageCode, deps: VoiceDeps): Promise<string> {
  if (!text) return "";
  try {
    const out = await deps.translateText({
      input: text,
      sourceLanguageCode: "en-IN",
      targetLanguageCode: languageCode,
    });
    return clean(out) || text;
  } catch {
    return text;
  }
}

// Fixed sentences are the same for every holder, so each is translated once
// per language and kept for the life of the process. Failures are not kept.
const fixedTranslations = new Map<string, string>();

async function fixedToNative(text: string, languageCode: LanguageCode, deps: VoiceDeps): Promise<string> {
  const key = `${languageCode}:${text}`;
  const cached = fixedTranslations.get(key);
  if (cached) return cached;
  const out = await toNative(text, languageCode, deps);
  if (out !== text) fixedTranslations.set(key, out);
  return out;
}

/** Test helper. */
export function resetTranslationCache(): void {
  fixedTranslations.clear();
}

async function speak(text: string, languageCode: LanguageCode, deps: VoiceDeps): Promise<string | null> {
  if (!text) return null;
  try {
    const result = await deps.synthesizeSpeech({
      text: cutGraphemes(text, READ_BACK_MAX_CHARS),
      languageCode,
    });
    return result.audioBase64 || null;
  } catch {
    return null;
  }
}

export async function lookupFixes(
  draft: Omit<CardDraft, "fields">,
  deps: Pick<VoiceDeps, "dbQuery">
): Promise<PronunciationFixRow[]> {
  const keys = nameLookupKeys(draft.fullNameEn, draft.fullNameNative);
  if (keys.length === 0) return [];
  try {
    const result = await deps.dbQuery<PronunciationFixRow>(
      `SELECT original_name, accepted_respelling FROM pronunciation_fixes
       WHERE lower(original_name) = ANY($1::text[]) AND language_code = $2
       ORDER BY created_at DESC`,
      [keys, draft.languageCode]
    );
    return result.rows;
  } catch {
    return [];
  }
}

export interface ReadBack {
  text: string;
  audioBase64: string | null;
  /** Set instead of the audio when the caller fetches the audio later. */
  token?: string;
}

/** Makes the audio now, or a signed note that /api/read-back turns into audio. */
async function voiceNowOrLater(
  spoken: string,
  languageCode: LanguageCode,
  deps: VoiceDeps,
  audioLater: boolean
): Promise<Omit<ReadBack, "text">> {
  if (!audioLater) return { audioBase64: await speak(spoken, languageCode, deps) };
  return {
    audioBase64: null,
    token: signReadBack({ text: cutGraphemes(spoken, READ_BACK_MAX_CHARS), languageCode }),
  };
}

const ENGLISH_NAME_LEAD = "In English letters it is written:";

/** Read-back text for the screen and audio for the speaker. */
export async function buildReadBack(
  draft: CardDraft,
  extra: string | null,
  deps: VoiceDeps,
  audioLater = false
): Promise<ReadBack> {
  const lang = draft.languageCode;
  if (!draft.fullNameEn) {
    const text = extra ?? (await fixedToNative("Please tell me your name.", lang, deps));
    return { text, ...(await voiceNowOrLater(text, lang, deps, audioLater)) };
  }
  const template = readBackTemplateEn(draft.fields);
  // The English spelling is said too, so a wrong `fullNameEn` cannot pass unnoticed.
  const sayEnglish = Boolean(draft.fullNameNative) && draft.fullNameNative !== draft.fullNameEn;
  const [lead, englishLead, tail, fixes] = await Promise.all([
    fixedToNative(template.lead, lang, deps),
    sayEnglish ? fixedToNative(ENGLISH_NAME_LEAD, lang, deps) : "",
    Promise.all(chunkSentences(template.tail).map((piece) => toNative(piece, lang, deps))),
    lookupFixes(draft, deps),
  ]);
  const parts: ReadBackParts = {
    lead,
    tail: tail.join(" "),
    english: sayEnglish ? `${englishLead} ${draft.fullNameEn}.` : undefined,
  };
  const shownName = draft.fullNameNative || draft.fullNameEn;
  const text = composeReadBack(parts, shownName, extra);
  // These changes go to TTS only. The card and the shown text keep the real name.
  const spokenParts = { ...parts, english: parts.english && `${englishLead} ${easeCapitals(draft.fullNameEn)}.` };
  const ttsText = composeReadBack(spokenParts, spokenName(draft.fullNameEn, draft.fullNameNative, fixes), extra);
  return { text, ...(await voiceNowOrLater(ttsText, lang, deps, audioLater)) };
}

export async function buildCaptions(
  draft: Pick<CardDraft, "languageCode">,
  event: EventInfo,
  deps: VoiceDeps
): Promise<{ en: string; native: string }> {
  let body = fallbackCaptionBody(event.name);
  try {
    const raw = await deps.chatComplete({
      messages: [
        {
          role: "system",
          content:
            "Write one short first-person social media caption (under 200 characters) about receiving an event card. Do not include the person's name, hashtags, handles or quotes. Reply with the caption only.",
        },
        // Only the event. The caption is public, and the details can be private.
        { role: "user", content: JSON.stringify({ event: event.name }) },
      ],
      temperature: 0.6,
      maxTokens: 120,
    });
    body = captionBody(raw, event.name);
  } catch {
    // Keep the fixed sentence.
  }
  const nativeBody = await toNative(body, draft.languageCode, deps);
  return { en: withTags(body, event), native: withTags(nativeBody, event) };
}

export async function runVoiceIntake(
  input: { audio: AudioInput; eventId: string; languageCode: LanguageCode; audioLater?: boolean },
  deps: VoiceDeps = defaultVoiceDeps
): Promise<VoiceIntakeResponse> {
  const { languageCode } = input;
  const event = await loadEvent(input.eventId, deps);
  const transcript = await transcribe(input.audio, languageCode, deps);

  const structured = await deps.structureFieldsFromSpeech({
    transcript,
    requiredFields: event.requiredFields,
    languageName: LANGUAGE_BY_CODE[languageCode].englishName,
  });
  const normalised = normaliseStructured(structured, event.requiredFields);
  const { fields } = normalised;
  let { fullNameEn, missingFields } = normalised;
  // Needs only the event, so it does not wait for the name. It never rejects.
  const captionsReady = buildCaptions({ languageCode }, event, deps);
  if (fullNameEn && !hasLatinLetter(fullNameEn)) {
    // The model put native script in the English slot.
    fullNameEn = await toLatinName(fullNameEn, languageCode, deps);
    if (!fullNameEn) {
      missingFields = [event.requiredFields.find(isNameField) ?? "name", ...missingFields];
    }
  }

  const fullNameNative = fullNameEn ? await nativeName(fullNameEn, transcript, languageCode, deps) : "";
  const draft: CardDraft = { languageCode, fullNameEn, fullNameNative, fields };

  let followUpQuestion: string | null = null;
  if (missingFields.length > 0) {
    followUpQuestion = cutGraphemes(
      clean(structured.followUpQuestion) ||
        (await toNative(`Please tell me your ${missingFields.join(", ")}.`, languageCode, deps)),
      MAX_FOLLOW_UP_CHARS
    );
  }

  const [readBack, captions] = await Promise.all([
    buildReadBack(draft, followUpQuestion, deps, input.audioLater),
    captionsReady,
  ]);

  return assembleIntakeResponse({
    signed: newDraft({ eventId: input.eventId, source: "voice", draft }),
    transcript,
    missingFields,
    followUpQuestion,
    readBackText: readBack.text,
    readBackAudioBase64: readBack.audioBase64,
    ...(readBack.token && { readBackToken: readBack.token }),
    socialCaptionEn: captions.en,
    socialCaptionNative: captions.native,
  });
}

export async function runVoiceCorrect(
  input: { audio: AudioInput; eventId: string; languageCode: LanguageCode; draft: CardDraft; signed?: DraftPayload | null; audioLater?: boolean },
  deps: VoiceDeps = defaultVoiceDeps
): Promise<VoiceCorrectResponse> {
  const { languageCode } = input;
  const event = await loadEvent(input.eventId, deps);
  // Only event field names reach the system prompt. Client text stays in the user message.
  const allowed = eventFieldNames(event.requiredFields);
  const draft = sanitiseDraft(input.draft, event.requiredFields);
  const transcript = await transcribe(input.audio, languageCode, deps);

  const raw = await deps.chatComplete({
    messages: [
      {
        role: "system",
        content: [
          "A person is correcting their ID card by voice. You get the current card and what they said.",
          `Return ONLY JSON: {"updates": {"<key>": "<new value>"}}. Allowed keys: fullNameEn, ${allowed.join(", ")}.`,
          "Include only the keys the person asked to change. fullNameEn is the name in English letters.",
          'People often say the right and the wrong value together, such as "my college is A, not B" or "not B, it is A". The new value is the one they say is right (A). Never return the value they reject.',
          "The speech text may spell the old value a little differently from the card. Treat that as the old value, not as a change.",
          'Spell names exactly as the person spells them. If nothing is clearly corrected, return {"updates": {}}.',
        ].join(" "),
      },
      {
        role: "user",
        content: JSON.stringify({
          card: { fullNameEn: draft.fullNameEn, ...draft.fields },
          correction: transcript,
        }),
      },
    ],
    temperature: 0.1,
    maxTokens: 300,
  });

  const updates = parseFieldUpdates(raw, allowed);
  if (updates?.fullNameEn && !hasLatinLetter(updates.fullNameEn)) {
    // Same rule as intake: the English slot only takes Latin letters.
    updates.fullNameEn = (await toLatinName(updates.fullNameEn, languageCode, deps)) || undefined;
  }
  if (!updates || (!updates.fullNameEn && Object.keys(updates.fields).length === 0)) {
    const text = await fixedToNative(
      "Sorry, I could not understand the correction. Please say it once more.",
      languageCode,
      deps
    );
    const { audioBase64, token } = await voiceNowOrLater(text, languageCode, deps, input.audioLater ?? false);
    return assembleCorrectResponse({
      draft,
      signed: input.signed ?? null,
      transcript,
      readBackText: text,
      readBackAudioBase64: audioBase64,
      ...(token && { readBackToken: token }),
    });
  }

  const updated = applyFieldUpdates(draft, updates);
  if (updated.fullNameEn !== draft.fullNameEn) {
    // The English name changed. The holder's own native spelling wins if the
    // correction has it, but not the spelling that is on the card now: that
    // is the one being rejected. Otherwise transliterate the new name.
    const spoken = await nativeNameFromTranscript(updated.fullNameEn, transcript, languageCode, deps);
    updated.fullNameNative =
      spoken && spoken !== norm(draft.fullNameNative)
        ? spoken
        : await transliterate(updated.fullNameEn, languageCode, deps);
  }
  // When the English name did not change, the native name is left as it is.
  const readBack = await buildReadBack(updated, null, deps, input.audioLater);
  return assembleCorrectResponse({
    draft: updated,
    signed: input.signed ?? null,
    transcript,
    readBackText: readBack.text,
    readBackAudioBase64: readBack.audioBase64,
    ...(readBack.token && { readBackToken: readBack.token }),
  });
}

async function transcribe(audio: AudioInput, languageCode: LanguageCode, deps: VoiceDeps): Promise<string> {
  const result = await deps.transcribeSpeech({
    audioBuffer: audio.buffer,
    filename: audio.filename,
    mimeType: audio.mimeType,
    languageCode,
    mode: "codemix",
  });
  const transcript = result.transcript.trim();
  if (!transcript) {
    throw new IntakeError(
      "We could not hear any speech in the recording. Please record again.",
      422,
      "EMPTY_TRANSCRIPT"
    );
  }
  return transcript;
}

/**
 * In codemix mode Saaras writes the name in native script for some languages
 * (Hindi, Marathi, Odia) and in Latin letters for others. When the native
 * spelling is there, it is the holder's own and is better than a round trip
 * through English, which changed an Odia surname in a live run.
 */
async function nativeNameFromTranscript(
  fullNameEn: string,
  transcript: string,
  languageCode: LanguageCode,
  deps: VoiceDeps
): Promise<string | null> {
  if (transcript.toLowerCase().includes(fullNameEn.toLowerCase())) return null;
  try {
    const raw = await deps.chatComplete({
      messages: [
        {
          role: "system",
          content:
            'Copy the speaker\'s own full name exactly as it is written in this speech text. Do not translate, respell or change any character. If the speaker says "my name is A, not B", copy A, never B. Do not copy the name of another person. Reply with the name only. If there is no name, reply NONE.',
        },
        { role: "user", content: transcript },
      ],
      temperature: 0,
      maxTokens: 60,
    });
    const candidate = pickNativeName(raw, transcript, fullNameEn, languageCode);
    if (!candidate) return null;
    // Tie the copy to the holder's name: written back in English letters it
    // must be close to the English name. If this cannot be checked, the copy
    // is not used.
    const roman = await deps.transliterateName({
      input: candidate,
      sourceLanguageCode: languageCode,
      targetLanguageCode: "en-IN",
    });
    return namesLooselyMatch(roman, fullNameEn) ? candidate : null;
  } catch {
    return null;
  }
}

/** A native-script name in English letters, or "" when that cannot be done. */
export async function toLatinName(name: string, languageCode: LanguageCode, deps: VoiceDeps): Promise<string> {
  try {
    const out = clean(
      await deps.transliterateName({ input: name, sourceLanguageCode: languageCode, targetLanguageCode: "en-IN" })
    );
    return hasLatinLetter(out) ? cutGraphemes(out, MAX_FIELD_VALUE_CHARS) : "";
  } catch {
    return "";
  }
}

async function nativeName(
  fullNameEn: string,
  transcript: string,
  languageCode: LanguageCode,
  deps: VoiceDeps
): Promise<string> {
  return (
    (await nativeNameFromTranscript(fullNameEn, transcript, languageCode, deps)) ??
    (await transliterate(fullNameEn, languageCode, deps))
  );
}

export async function transliterate(name: string, languageCode: LanguageCode, deps: VoiceDeps): Promise<string> {
  const out = await deps.transliterateName({
    input: name,
    sourceLanguageCode: "en-IN",
    targetLanguageCode: languageCode,
  });
  return clean(out) || name;
}
