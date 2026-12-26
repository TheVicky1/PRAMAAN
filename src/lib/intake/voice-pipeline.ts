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

// ---------- pure helpers ----------

export function isNameField(field: string): boolean {
  return /^(full[\s_-]?)?name(en)?$/i.test(field.trim());
}

function clean(value: unknown): string {
  return typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "";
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
    const value = clean(raw).slice(0, MAX_FIELD_VALUE_CHARS);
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
}

/**
 * English read-back. The name is never part of this text. The tail is a list
 * of short sentences (one per field, then the closing line) so that each one
 * fits a single translate call.
 */
export function readBackTemplateEn(fields: Record<string, string>): { lead: string; tail: string[] } {
  const details = Object.entries(fields).map(([key, value]) =>
    `${key}: ${value}.`.slice(0, TRANSLATE_PIECE_MAX_CHARS)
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
 * Puts the name between the translated parts, untouched. If the text is too
 * long for TTS, the tail is shortened. The name and the follow-up stay whole.
 */
export function composeReadBack(
  parts: ReadBackParts,
  name: string,
  extra: string | null = null,
  maxChars: number = READ_BACK_MAX_CHARS
): string {
  const join = (tail: string) =>
    [parts.lead, `${name}.`, tail, extra ?? ""]
      .map((part) => part.trim())
      .filter(Boolean)
      .join(" ");
  const tail = parts.tail.trim();
  const full = join(tail);
  if (full.length <= maxChars) return full;
  const shortened = join(tail.slice(0, Math.max(0, tail.length - (full.length - maxChars))));
  return shortened.slice(0, maxChars);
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
        word
    )
    .join(" ");
}

/**
 * Checks a name the model says it copied from the transcript. It is used only
 * if it is in the transcript letter for letter, is not in Latin letters, and
 * has as many words as the English name. Otherwise null.
 */
export function pickNativeName(candidate: string, transcript: string, fullNameEn: string): string | null {
  const name = clean(candidate).replace(/^["'`\s]+|["'`\s.,।॥]+$/g, "");
  if (!name || /\p{Script=Latin}/u.test(name) || !/\p{L}/u.test(name)) return null;
  if (!transcript.includes(name)) return null;
  if (name.split(" ").length !== clean(fullNameEn).split(" ").length) return null;
  return name;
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
    const value = clean(rawValue).slice(0, MAX_FIELD_VALUE_CHARS);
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
    const value = clean(raw).slice(0, MAX_FIELD_VALUE_CHARS);
    if (target && value) fields[target] = value;
  }
  return { ...draft, fields };
}

// ---------- response assembly ----------

// The only place a draft leaves the server. When the signed `draftToken` is
// agreed, compute it here from the draft (and its flag reasons) and return it
// next to the draft. Both routes go through this function.
function sealDraft(draft: CardDraft): { draft: CardDraft } {
  return { draft };
}

export function assembleIntakeResponse(
  parts: Omit<VoiceIntakeResponse, "cardDraft"> & { draft: CardDraft }
): VoiceIntakeResponse {
  const { draft, ...rest } = parts;
  return { cardDraft: sealDraft(draft).draft, ...rest };
}

export function assembleCorrectResponse(
  parts: Omit<VoiceCorrectResponse, "updatedDraft"> & { draft: CardDraft }
): VoiceCorrectResponse {
  const { draft, ...rest } = parts;
  return { updatedDraft: sealDraft(draft).draft, ...rest };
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
async function toNative(text: string, languageCode: LanguageCode, deps: VoiceDeps): Promise<string> {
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
      text: text.slice(0, READ_BACK_MAX_CHARS),
      languageCode,
    });
    return result.audioBase64 || null;
  } catch {
    return null;
  }
}

async function lookupFixes(draft: CardDraft, deps: VoiceDeps): Promise<PronunciationFixRow[]> {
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

/** Read-back text for the screen and audio for the speaker. */
export async function buildReadBack(
  draft: CardDraft,
  extra: string | null,
  deps: VoiceDeps
): Promise<{ text: string; audioBase64: string | null }> {
  const lang = draft.languageCode;
  if (!draft.fullNameEn) {
    const text = extra ?? (await fixedToNative("Please tell me your name.", lang, deps));
    return { text, audioBase64: await speak(text, lang, deps) };
  }
  const template = readBackTemplateEn(draft.fields);
  const [lead, tail, fixes] = await Promise.all([
    fixedToNative(template.lead, lang, deps),
    Promise.all(chunkSentences(template.tail).map((piece) => toNative(piece, lang, deps))),
    lookupFixes(draft, deps),
  ]);
  const parts = { lead, tail: tail.join(" ") };
  const shownName = draft.fullNameNative || draft.fullNameEn;
  const text = composeReadBack(parts, shownName, extra);
  // The respelling goes to TTS only. The card and the shown text keep the real name.
  const ttsText = composeReadBack(parts, spokenName(draft.fullNameEn, draft.fullNameNative, fixes), extra);
  return { text, audioBase64: await speak(ttsText, lang, deps) };
}

async function buildCaptions(
  draft: CardDraft,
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
        { role: "user", content: JSON.stringify({ event: event.name, details: draft.fields }) },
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
  input: { audio: AudioInput; eventId: string; languageCode: LanguageCode },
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
  const { fullNameEn, fields, missingFields } = normaliseStructured(structured, event.requiredFields);

  const fullNameNative = fullNameEn ? await nativeName(fullNameEn, transcript, languageCode, deps) : "";
  const draft: CardDraft = { languageCode, fullNameEn, fullNameNative, fields };

  let followUpQuestion: string | null = null;
  if (missingFields.length > 0) {
    followUpQuestion =
      clean(structured.followUpQuestion) ||
      (await toNative(`Please tell me your ${missingFields.join(", ")}.`, languageCode, deps));
  }

  const [readBack, captions] = await Promise.all([
    buildReadBack(draft, followUpQuestion, deps),
    buildCaptions(draft, event, deps),
  ]);

  return assembleIntakeResponse({
    draft,
    transcript,
    missingFields,
    followUpQuestion,
    readBackText: readBack.text,
    readBackAudioBase64: readBack.audioBase64,
    socialCaptionEn: captions.en,
    socialCaptionNative: captions.native,
  });
}

export async function runVoiceCorrect(
  input: { audio: AudioInput; eventId: string; languageCode: LanguageCode; draft: CardDraft },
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
  if (!updates) {
    const text = await fixedToNative(
      "Sorry, I could not understand the correction. Please say it once more.",
      languageCode,
      deps
    );
    return assembleCorrectResponse({
      draft,
      transcript,
      readBackText: text,
      readBackAudioBase64: await speak(text, languageCode, deps),
    });
  }

  const updated = applyFieldUpdates(draft, updates);
  if (updates.fullNameEn) {
    // The holder spoke about the name. Their own native spelling wins if the
    // transcript has it. Otherwise transliterate, and only if the name changed.
    const spoken = await nativeNameFromTranscript(updated.fullNameEn, transcript, deps);
    if (spoken) {
      updated.fullNameNative = spoken;
    } else if (updated.fullNameEn !== draft.fullNameEn) {
      updated.fullNameNative = await transliterate(updated.fullNameEn, languageCode, deps);
    }
  }
  const readBack = await buildReadBack(updated, null, deps);
  return assembleCorrectResponse({
    draft: updated,
    transcript,
    readBackText: readBack.text,
    readBackAudioBase64: readBack.audioBase64,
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
  deps: VoiceDeps
): Promise<string | null> {
  if (transcript.toLowerCase().includes(fullNameEn.toLowerCase())) return null;
  try {
    const raw = await deps.chatComplete({
      messages: [
        {
          role: "system",
          content:
            "Copy the speaker's own full name exactly as it is written in this speech text. Do not translate, respell or change any character. Reply with the name only. If there is no name, reply NONE.",
        },
        { role: "user", content: transcript },
      ],
      temperature: 0,
      maxTokens: 60,
    });
    return pickNativeName(raw, transcript, fullNameEn);
  } catch {
    return null;
  }
}

async function nativeName(
  fullNameEn: string,
  transcript: string,
  languageCode: LanguageCode,
  deps: VoiceDeps
): Promise<string> {
  return (
    (await nativeNameFromTranscript(fullNameEn, transcript, deps)) ??
    (await transliterate(fullNameEn, languageCode, deps))
  );
}

async function transliterate(name: string, languageCode: LanguageCode, deps: VoiceDeps): Promise<string> {
  const out = await deps.transliterateName({
    input: name,
    sourceLanguageCode: "en-IN",
    targetLanguageCode: languageCode,
  });
  return clean(out) || name;
}
