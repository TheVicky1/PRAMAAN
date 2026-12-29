/**
 * Makes the practice run that the scoreboard shows until the first real name is
 * tested. Every person here is made up and every voice is a computer voice.
 * Nothing is written to the database.
 *
 * Run: npx vite-node --config vitest.config.ts scripts/practice-run.ts
 */
import { existsSync, writeFileSync } from "node:fs";
import { containsName, sameName } from "@/lib/agnipariksha/match";
import { spokenSentence } from "@/lib/agnipariksha/runner";
import { synthesizeSpeech, transcribeSpeech, transliterateName } from "@/lib/sarvam";
import type { LanguageCode } from "@/types/pramaan";

const PEOPLE: Array<[LanguageCode, string, string]> = [
  ["hi-IN", "Neha Verma", "नेहा वर्मा"],
  ["hi-IN", "Sanjay Kushwaha", "संजय कुशवाहा"],
  ["mr-IN", "Snehal Jadhav", "स्नेहल जाधव"],
  ["mr-IN", "Omkar Deshpande", "ओंकार देशपांडे"],
  ["bn-IN", "Moumita Ghosh", "মৌমিতা ঘোষ"],
  ["bn-IN", "Subrata Mondal", "সুব্রত মণ্ডল"],
  ["ta-IN", "Kavitha Selvam", "கவிதா செல்வம்"],
  ["ta-IN", "Senthil Murugan", "செந்தில் முருகன்"],
  ["te-IN", "Swathi Reddy", "స్వాతి రెడ్డి"],
  ["te-IN", "Praveen Chowdary", "ప్రవీణ్ చౌదరి"],
  ["kn-IN", "Shruthi Gowda", "ಶ್ರುತಿ ಗೌಡ"],
  ["kn-IN", "Manjunath Shetty", "ಮಂಜುನಾಥ್ ಶೆಟ್ಟಿ"],
  ["ml-IN", "Athira Nair", "ആതിര നായർ"],
  ["ml-IN", "Vishnu Menon", "വിഷ്ണു മേനോൻ"],
  ["gu-IN", "Hetal Patel", "હેતલ પટેલ"],
  ["gu-IN", "Jignesh Solanki", "જિગ્નેશ સોલંકી"],
  ["pa-IN", "Simran Kaur", "ਸਿਮਰਨ ਕੌਰ"],
  ["pa-IN", "Gurdeep Singh", "ਗੁਰਦੀਪ ਸਿੰਘ"],
  ["od-IN", "Sasmita Behera", "ସସ୍ମିତା ବେହେରା"],
  ["od-IN", "Prakash Nayak", "ପ୍ରକାଶ ନାୟକ"],
];

/** Voice, then speech to text. The same check as the real Say test. */
async function spoken(text: string, languageCode: LanguageCode, en: string, native: string) {
  const { audioBase64 } = await synthesizeSpeech({ text, languageCode });
  const { transcript } = await transcribeSpeech({
    audioBuffer: Buffer.from(audioBase64, "base64"),
    filename: "say.wav",
    mimeType: "audio/wav",
    languageCode,
  });
  if (!transcript) throw new Error("empty transcript");
  return { output: transcript, passed: containsName(transcript, native) || containsName(transcript, en) };
}

async function test([languageCode, en, native]: (typeof PEOPLE)[number]) {
  const [written, say] = await Promise.all([
    transliterateName({ input: en, sourceLanguageCode: "en-IN", targetLanguageCode: languageCode }),
    spoken(spokenSentence(native, languageCode), languageCode, en, native),
  ]);
  return { languageCode, en, native, write: { output: written, passed: sameName(written, native) }, say };
}

if (existsSync(".env.local")) process.loadEnvFile(".env.local");
const names: Awaited<ReturnType<typeof test>>[] = [];
for (let i = 0; i < PEOPLE.length; i += 4) names.push(...(await Promise.all(PEOPLE.slice(i, i + 4).map(test))));
const testedOn = new Date().toLocaleDateString("en-GB", { timeZone: "Asia/Kolkata", day: "numeric", month: "long", year: "numeric" });
writeFileSync("src/lib/agnipariksha/practice-run.json", `${JSON.stringify({ testedOn, names }, null, 2)}\n`);
for (const { en, write, say } of names) console.log(en, "| write", write.passed, write.output, "| say", say.passed, say.output);
