import { STOPS } from "@/lib/yatra/stops";

/** A made-up person. The spellings are Sarvam's own, from the recording in public/yatra. */
export const BROKEN_NAME = "Jyotsna Deshmukh";
const SPELLINGS = [
  ["জ্যোত্স্না দেশমুখ", "Jyotishna Deshmukh"],
  ["ஜோதிஷ்ணா தேஷ்முக்", "Jyotishna Deshmukh"],
  ["ಜ್ಯೋತಿಷ್ಯನ ದೇಶಮುಖ್", "Jyotishya na deshmukh"],
  ["జ్యోతిష్య నా దేశ్\u200cముఖ్", "Jyotishya Na Deshmukh"],
  ["ज्योतिषीय ना देशमुख", "Jyotishiya na deshmukh"],
  ["ਜੋਤਸ਼ੀਆ ਨਾ ਦੇਸ਼ਮੁਖ", "Jyotishi na Deshmukh"],
] as const;

export const BROKEN_STOPS = STOPS.map(({ city, languageCode }, index) => ({
  city,
  languageCode,
  native: SPELLINGS[index][0],
  english: SPELLINGS[index][1],
}));
