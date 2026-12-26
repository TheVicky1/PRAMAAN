import type { LanguageCode } from "@/types/pramaan";

export interface LanguageSample {
  /** [given name, surname], kept apart so the badge always sets them on two lines. */
  nameEn: readonly [string, string];
  nameNative: readonly [string, string];
  role: string;
  city: string;
  /** Spellings of the given name that a registration desk might plausibly type instead. */
  misspellings: readonly [string, string];
}

/** Fictional people. Names are picked because their English spelling is easy to get wrong. */
export const LANGUAGE_SAMPLES: Record<LanguageCode, LanguageSample> = {
  "hi-IN": { nameEn: ["Aishwarya", "Mishra"], nameNative: ["ऐश्वर्या", "मिश्रा"], role: "Speaker", city: "Lucknow", misspellings: ["Ishwarya", "Aishvarya"] },
  "ta-IN": { nameEn: ["Ezhil", "Murugan"], nameNative: ["எழில்", "முருகன்"], role: "Mentor", city: "Madurai", misspellings: ["Elil", "Ezil"] },
  "te-IN": { nameEn: ["Sravani", "Reddy"], nameNative: ["శ్రావణి", "రెడ్డి"], role: "Participant", city: "Warangal", misspellings: ["Shravani", "Sravni"] },
  "kn-IN": { nameEn: ["Chethan", "Gowda"], nameNative: ["ಚೇತನ್", "ಗೌಡ"], role: "Volunteer", city: "Mysuru", misspellings: ["Chetan", "Chaitan"] },
  "ml-IN": { nameEn: ["Anagha", "Nambiar"], nameNative: ["അനഘ", "നമ്പ്യാർ"], role: "Speaker", city: "Kannur", misspellings: ["Anaga", "Angha"] },
  "bn-IN": { nameEn: ["Souvik", "Chatterjee"], nameNative: ["সৌভিক", "চ্যাটার্জী"], role: "Mentor", city: "Kolkata", misspellings: ["Sauvik", "Shouvik"] },
  "mr-IN": { nameEn: ["Dnyaneshwari", "Patil"], nameNative: ["ज्ञानेश्वरी", "पाटील"], role: "Volunteer", city: "Pune", misspellings: ["Gyaneshwari", "Dyaneshwari"] },
  "gu-IN": { nameEn: ["Krushna", "Solanki"], nameNative: ["કૃષ્ણા", "સોલંકી"], role: "Participant", city: "Rajkot", misspellings: ["Krishna", "Krusna"] },
  "pa-IN": { nameEn: ["Gurpreet", "Kaur"], nameNative: ["ਗੁਰਪ੍ਰੀਤ", "ਕੌਰ"], role: "Mentor", city: "Ludhiana", misspellings: ["Gurprit", "Gurpeet"] },
  "od-IN": { nameEn: ["Subhashree", "Mohapatra"], nameNative: ["ଶୁଭଶ୍ରୀ", "ମହାପାତ୍ର"], role: "Speaker", city: "Cuttack", misspellings: ["Shubhashree", "Subhasri"] },
};
