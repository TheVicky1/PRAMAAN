/**
 * Shared TypeScript contracts and language mappings for PRAMAAN & Agnipariksha.
 * All 4 team streams build against these interfaces to enable parallel, non-blocking work.
 */

export type LanguageCode =
  | "hi-IN"
  | "ta-IN"
  | "te-IN"
  | "kn-IN"
  | "ml-IN"
  | "bn-IN"
  | "mr-IN"
  | "gu-IN"
  | "pa-IN"
  | "od-IN";

export interface SupportedLanguage {
  code: LanguageCode;
  /** Odia uses or-IN on realtime STT endpoints and od-IN elsewhere. */
  sttCode: string;
  englishName: string;
  nativeName: string;
  scriptName: string;
}

export const SUPPORTED_LANGUAGES: readonly SupportedLanguage[] = [
  { code: "hi-IN", sttCode: "hi-IN", englishName: "Hindi", nativeName: "हिन्दी", scriptName: "Devanagari" },
  { code: "ta-IN", sttCode: "ta-IN", englishName: "Tamil", nativeName: "தமிழ்", scriptName: "Tamil" },
  { code: "te-IN", sttCode: "te-IN", englishName: "Telugu", nativeName: "తెలుగు", scriptName: "Telugu" },
  { code: "kn-IN", sttCode: "kn-IN", englishName: "Kannada", nativeName: "ಕನ್ನಡ", scriptName: "Kannada" },
  { code: "ml-IN", sttCode: "ml-IN", englishName: "Malayalam", nativeName: "മലയാളം", scriptName: "Malayalam" },
  { code: "bn-IN", sttCode: "bn-IN", englishName: "Bengali", nativeName: "বাংলা", scriptName: "Bengali" },
  { code: "mr-IN", sttCode: "mr-IN", englishName: "Marathi", nativeName: "मराठी", scriptName: "Devanagari" },
  { code: "gu-IN", sttCode: "gu-IN", englishName: "Gujarati", nativeName: "ગુજરાતી", scriptName: "Gujarati" },
  { code: "pa-IN", sttCode: "pa-IN", englishName: "Punjabi", nativeName: "ਪੰਜਾਬੀ", scriptName: "Gurmukhi" },
  { code: "od-IN", sttCode: "or-IN", englishName: "Odia", nativeName: "ଓଡ଼ିଆ", scriptName: "Odia" },
] as const;

export const LANGUAGE_BY_CODE: Record<LanguageCode, SupportedLanguage> =
  SUPPORTED_LANGUAGES.reduce(
    (acc, lang) => {
      acc[lang.code] = lang;
      return acc;
    },
    {} as Record<LanguageCode, SupportedLanguage>
  );

/**
 * Resolves the exact Sarvam API language code for a given endpoint type.
 * Ensures Odia uses `or-IN` for STT (`saaras`) and `od-IN` for translate/TTS/LLM.
 */
export function resolveSarvamLanguageCode(
  code: LanguageCode,
  endpoint: "stt" | "translate" | "tts" | "llm"
): string {
  const entry = LANGUAGE_BY_CODE[code];
  return endpoint === "stt" ? entry.sttCode : entry.code;
}

export type CardStatus = "pending" | "flagged" | "valid" | "expired" | "revoked";

export interface OrganiserRecord {
  id: string;
  email: string;
  name: string;
  createdAt: string;
}

export interface BadgeElementLayout {
  /** Horizontal offset in px relative to natural position. */
  x?: number;
  /** Vertical offset in px relative to natural position. */
  y?: number;
  /** Custom text override for labels, titles, issuer, or added text blocks. */
  text?: string;
  /** True when the organiser deleted/hid this element from the badge. */
  hidden?: boolean;
}

export type BadgeLayout = Record<string, BadgeElementLayout>;

export interface EventShareConfig {
  /** Whether participants see the LinkedIn share option. */
  linkedin: boolean;
  /** Whether participants see the X share option. */
  x: boolean;
  /** Optional starter post message template that participants can edit before posting. */
  postMessage?: string;
}

export interface EventThemeConfig {
  primaryColor: string;
  accentColor: string;
  badgeStyle:
    | "minimal"
    | "modern"
    | "classic"
    | "woven"
    | "arch"
    | "bold"
    | "naam"
    | "stub"
    | "editorial"
    | "kaarigari"
    | "roleblock"
    | "generative"
    | "terminal"
    | "sticker"
    | "diagonal"
    | "pass";
  /** Details shown for each person, such as "college" or "role". */
  fields: string[];
  /** One language for every badge. Missing means each person's own language. */
  language?: LanguageCode;
  /** College or organisation printed under the event name. */
  hostName?: string;
  /** Optional per-element position/text/visibility overrides from the Badge Preview editor. */
  layout?: BadgeLayout;
  /** Optional extra partner or sponsor logos (up to 6). */
  partnerLogos?: string[];
  /** Optional sharing toggles (LinkedIn/X) and starter post message template. */
  shareConfig?: EventShareConfig;
}

export interface EventConfig {
  id: string;
  organiserId: string;
  name: string;
  prompt: string;
  themeConfig: EventThemeConfig;
  logoUrl: string | null;
  hashtag: string | null;
  socialHandles: string | null;
  createdAt: string;
}

export interface CardRecord {
  id: string;
  eventId: string;
  status: CardStatus;
  languageCode: LanguageCode;
  fullNameEn: string;
  fullNameNative: string;
  fields: Record<string, string>;
  voiceClipUrl: string | null;
  clonedVoiceId: string | null;
  prismConfidence: number | null;
  flagReasons: string[];
  approvedBy: string | null;
  approvedAt: string | null;
  createdAt: string;
}

export interface PublicVerifyResponse {
  cardId: string;
  status: CardStatus;
  eventName: string;
  issuerName: string;
  issuedAt: string | null;
  languageCode: LanguageCode;
  fullNameEn: string;
  fullNameNative: string;
  fields: Record<string, string>;
  audioUrl: string | null;
}

export interface VoiceIntakeResponse {
  cardDraft: {
    languageCode: LanguageCode;
    fullNameEn: string;
    fullNameNative: string;
    fields: Record<string, string>;
  };
  transcript: string;
  missingFields: string[];
  followUpQuestion: string | null;
  readBackText: string;
  readBackAudioBase64: string | null;
  /** Sent instead of the audio when the form had `audioLater=1`. Post it to `/api/read-back`. */
  readBackToken?: string;
  socialCaptionEn: string;
  socialCaptionNative: string;
  /** The signed draft. Send it to `/api/voice-correct` or `/api/cards/confirm`. */
  draftToken: string;
}

export interface VoiceCorrectResponse {
  updatedDraft: VoiceIntakeResponse["cardDraft"];
  transcript: string;
  readBackText: string;
  readBackAudioBase64: string | null;
  /** Sent instead of the audio when the form had `audioLater=1`. Post it to `/api/read-back`. */
  readBackToken?: string;
  /** Null when the request sent a plain `cardDraft` instead of a token. */
  draftToken: string | null;
}

export interface ReadBackResponse {
  audioBase64: string;
}

/** Nothing is saved until the holder confirms the draft. */
export interface DocIntakeResponse {
  draftToken: string;
  cardDraft: VoiceIntakeResponse["cardDraft"];
  readBackText: string;
  readBackAudioBase64: string | null;
  /** Sent instead of the audio when the form had `audioLater=1`. Post it to `/api/read-back`. */
  readBackToken?: string;
  /** The status the card gets if it is confirmed as it is. */
  status: CardStatus;
  extractedFields: Record<string, string>;
  fullNameEn: string;
  fullNameNative: string;
  prismConfidence: number | null;
  flagReasons: string[];
}

export interface ConfirmCardRequest {
  eventId: string;
  draftToken: string;
  /** Changes the holder typed. They flag the card for the organiser. */
  edits?: { fullNameEn?: string; fullNameNative?: string; fields?: Record<string, string> };
}

export interface ConfirmCardResponse {
  cardId: string;
  status: CardStatus;
  /** True when this badge was already sent with other details. Those are the ones that count. */
  sentEarlier: boolean;
  /** Proves this badge is yours. Keep it on the phone and post it to `/api/participant/cards` after login. */
  claimToken: string;
}

export type AgniparikshaItemType =
  | "own_name"
  | "surname"
  | "parent_name"
  | "hometown"
  | "college"
  | "address";

export type AgniparikshaStep = "hear" | "read" | "write" | "say";

export interface AgniparikshaVolunteer {
  id: string;
  displayName: string;
  nativeLanguage: LanguageCode;
  consentPublishName: boolean;
  consentPublishAudio: boolean;
  createdAt: string;
}

export interface AgniparikshaItem {
  id: string;
  volunteerId: string;
  itemType: AgniparikshaItemType;
  expectedEn: string;
  expectedNative: string;
  audioUrl: string | null;
  docImageUrl: string | null;
}

export interface AgniparikshaResult {
  id: string;
  itemId: string;
  step: AgniparikshaStep;
  modelOutput: string;
  autoPassed: boolean;
  ownerPassed: boolean | null;
  suggestedRespelling: string | null;
  respellingAccepted: boolean;
  createdAt: string;
}

export interface PronunciationFix {
  id: string;
  originalName: string;
  languageCode: LanguageCode;
  acceptedRespelling: string;
  sourceResultId: string | null;
  createdAt: string;
}

export interface AgniparikshaStepStats {
  step: AgniparikshaStep;
  total: number;
  autoPassed: number;
  ownerPassed: number;
  /** Results their owner has checked so far. The owner rate is ownerPassed / ownerJudged. */
  ownerJudged: number;
}

export interface AgniparikshaLanguageStats extends AgniparikshaStepStats {
  languageCode: LanguageCode;
}

export interface AgniparikshaStatsResponse {
  /** Names with at least one result. */
  totalItems: number;
  /** Null until an owner rejects a clip. Show "Not enough data yet", never 0%. */
  gapNumberPercent: number | null;
  byStep: AgniparikshaStepStats[];
  /** One row for each language and step that has results. */
  byLanguage: AgniparikshaLanguageStats[];
  consentedExamples: Array<{
    originalName: string;
    /** The owner's own spelling in their script. */
    expectedNative: string;
    languageCode: LanguageCode;
    step: AgniparikshaStep;
    modelOutput: string;
    acceptedRespelling: string | null;
  }>;
}

export interface ApiErrorResponse {
  error: string;
  code?: string;
}
