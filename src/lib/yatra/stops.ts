import type { LanguageCode } from "@/types/pramaan";

export const STOP_IDS = ["kolkata", "chennai", "bengaluru", "hyderabad", "mumbai", "amritsar"] as const;
export type StopId = (typeof STOP_IDS)[number];

export interface YatraStop {
  id: StopId;
  city: string;
  cityNative: string;
  languageCode: LanguageCode;
  languageName: string;
  /** Position on the route drawing, from longitude and latitude. */
  x: number;
  y: number;
}

/** Every journey starts and ends here, in English letters. */
export const HOME = { city: "Delhi", x: 90, y: 62 } as const;

/** One loop around the country, in this order. The order is geographic. */
export const STOPS: readonly YatraStop[] = [
  { id: "kolkata", city: "Kolkata", cityNative: "কলকাতা", languageCode: "bn-IN", languageName: "Bengali", x: 226, y: 146 },
  { id: "chennai", city: "Chennai", cityNative: "சென்னை", languageCode: "ta-IN", languageName: "Tamil", x: 138, y: 280 },
  { id: "bengaluru", city: "Bengaluru", cityNative: "ಬೆಂಗಳೂರು", languageCode: "kn-IN", languageName: "Kannada", x: 88, y: 282 },
  { id: "hyderabad", city: "Hyderabad", cityNative: "హైదరాబాద్", languageCode: "te-IN", languageName: "Telugu", x: 104, y: 220 },
  { id: "mumbai", city: "Mumbai", cityNative: "मुंबई", languageCode: "mr-IN", languageName: "Marathi", x: 34, y: 196 },
  { id: "amritsar", city: "Amritsar", cityNative: "ਅੰਮ੍ਰਿਤਸਰ", languageCode: "pa-IN", languageName: "Punjabi", x: 62, y: 20 },
];

export const STOP_BY_ID = new Map<string, YatraStop>(STOPS.map((stop) => [stop.id, stop]));

export interface StopResult {
  /** The name in the local script. */
  native: string;
  /** The same name back in English letters. The next stop starts from this. */
  english: string;
  /** Null when the voice failed. The journey can go on without it. */
  audioBase64: string | null;
}
