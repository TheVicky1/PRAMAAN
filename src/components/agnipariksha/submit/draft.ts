import { VOLUNTEER_ITEMS, spellingProblem, type ItemSlot } from "@/lib/agnipariksha/items";
import type { LanguageCode } from "@/types/pramaan";

export interface Answer {
  expectedEn: string;
  expectedNative: string;
  audio: File | null;
}

export interface Consent {
  agreed: boolean;
  consentPublishName: boolean;
  consentPublishAudio: boolean;
}

export interface Draft extends Consent {
  /** Made once. Sending twice with the same key never makes a second volunteer. */
  key: string;
  language: LanguageCode;
  answers: Partial<Record<ItemSlot, Answer>>;
  /** -1 is the consent page, then one per item, then the last check. */
  step: number;
  savedAt: number;
}

export const CONSENT_STEP = -1;
export const REVIEW_STEP = VOLUNTEER_ITEMS.length;
export const MAX_AGE_MS = 24 * 60 * 60 * 1000;

export const EMPTY_ANSWER: Answer = { expectedEn: "", expectedNative: "", audio: null };

export const isBlank = ({ expectedEn, expectedNative, audio }: Answer) =>
  !expectedEn.trim() && !expectedNative.trim() && !audio;

/** What still stops this answer from being used, or null. */
export const answerProblem = (answer: Answer, language: LanguageCode) =>
  spellingProblem(answer.expectedEn, answer.expectedNative, language) ??
  (answer.audio ? null : "Record yourself saying it.");

/** The other script's spelling and the recordings only fit the language they were made in. */
export function withLanguage(draft: Draft, language: LanguageCode): Draft {
  if (draft.language === language) return draft;
  const answers = Object.fromEntries(
    Object.entries(draft.answers).map(([slot, answer]) => [slot, { ...EMPTY_ANSWER, expectedEn: answer.expectedEn }])
  );
  return { ...draft, language, answers };
}

export const losesAnswers = (draft: Draft, language: LanguageCode) =>
  draft.language !== language &&
  Object.values(draft.answers).some((answer) => answer.expectedNative.trim() || answer.audio);

export const isFresh = (draft: Draft, now: number) => now - draft.savedAt < MAX_AGE_MS;

/** The request the route expects. */
export function toParts({ key, language, agreed, consentPublishName, consentPublishAudio, answers }: Draft) {
  const given = VOLUNTEER_ITEMS.flatMap(({ slot }) => {
    const answer = answers[slot];
    return answer && !isBlank(answer) ? [{ slot, ...answer }] : [];
  });
  const parts: Record<string, string | File> = {
    answers: JSON.stringify({
      key,
      languageCode: language,
      agreed,
      consentPublishName,
      consentPublishAudio,
      items: given.map(({ slot, expectedEn, expectedNative }) => ({ slot, expectedEn, expectedNative })),
    }),
  };
  for (const { slot, audio } of given) if (audio) parts[`audio_${slot}`] = audio;
  return parts;
}
