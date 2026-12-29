import type { LanguageCode, VoiceIntakeResponse } from "@/types/pramaan";
import { cleanName, isEntirelyInScript } from "./doc-fields";
import { newDraft } from "./draft-token";
import {
  IntakeError,
  MAX_FOLLOW_UP_CHARS,
  assembleIntakeResponse,
  buildCaptions,
  buildReadBack,
  cutGraphemes,
  defaultVoiceDeps,
  eventFieldNames,
  hasLatinLetter,
  namesLooselyMatch,
  loadEvent,
  toLatinName,
  toNative,
  transliterate,
  type VoiceDeps,
} from "./voice-pipeline";

/** The organiser sees this, because no recording was made for this badge. */
export const FROM_POST = "The name came from a post they made here, not from a recording for this badge";

export interface NameInput {
  eventId: string;
  languageCode: LanguageCode;
  fullNameEn: string;
  fullNameNative: string;
}

/** The browser sends both spellings, so they could be two people. Read back in English letters, the way a recording is checked. */
async function isSameName(given: string, fullNameEn: string, languageCode: LanguageCode, deps: VoiceDeps): Promise<boolean> {
  if (!isEntirelyInScript(given, languageCode)) return false;
  const readsAs = await toLatinName(given, languageCode, deps);
  // When it can't be read back there is nothing to compare, and the person still checks it.
  return readsAs === "" || namesLooselyMatch(readsAs, fullNameEn);
}

/**
 * Starts a badge from a name the person already gave with their post. It is the
 * same draft a recording gives, so they still check it and the organiser still approves it.
 */
export async function runNameIntake(input: NameInput, deps: VoiceDeps = defaultVoiceDeps): Promise<VoiceIntakeResponse> {
  const { eventId, languageCode } = input;
  const fullNameEn = cleanName(input.fullNameEn);
  if (!hasLatinLetter(fullNameEn)) throw new IntakeError("Say your name to start.", 422, "NAME_REQUIRED");
  const event = await loadEvent(eventId, deps);
  const captionsReady = buildCaptions({ languageCode }, event, deps);

  // An event can fix another language than the one the post was made in.
  const given = cleanName(input.fullNameNative);
  const fullNameNative = (await isSameName(given, fullNameEn, languageCode, deps)) ? given : await transliterate(fullNameEn, languageCode, deps).catch(() => fullNameEn);
  const draft = { languageCode, fullNameEn, fullNameNative, fields: {} };
  const missingFields = eventFieldNames(event.requiredFields);
  const followUpQuestion = missingFields.length > 0
    ? cutGraphemes(await toNative(`Please tell me your ${missingFields.join(", ")}.`, languageCode, deps), MAX_FOLLOW_UP_CHARS)
    : null;
  const [readBack, captions] = await Promise.all([buildReadBack(draft, followUpQuestion, deps, true), captionsReady]);
  return assembleIntakeResponse({
    signed: newDraft({ eventId, source: "voice", draft, flagReasons: [FROM_POST] }),
    transcript: "",
    missingFields,
    followUpQuestion,
    readBackText: readBack.text,
    readBackAudioBase64: readBack.audioBase64,
    ...(readBack.token && { readBackToken: readBack.token }),
    socialCaptionEn: captions.en,
    socialCaptionNative: captions.native,
  });
}
