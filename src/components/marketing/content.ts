// Copy and sample data for the landing page. Kept in one file so the team can
// fix a spelling without touching layout code.

export type ScriptKey =
  | "hi"
  | "ta"
  | "te"
  | "kn"
  | "ml"
  | "bn"
  | "mr"
  | "gu"
  | "pa"
  | "od";

export interface SampleHolder {
  script: ScriptKey;
  language: string;
  nameEn: string;
  nameNative: string;
  college: string;
  role: string;
}

// One sample holder per supported language. Native spellings need a check by
// a native reader before launch (tracked in docs/Abhinav/issue-20.md).
export const HOLDERS: SampleHolder[] = [
  { script: "mr", language: "Marathi", nameEn: "Dnyaneshwar Kulkarni", nameNative: "ज्ञानेश्वर कुलकर्णी", college: "COEP Pune", role: "Mentor" },
  { script: "ta", language: "Tamil", nameEn: "Tamizhselvi Murugan", nameNative: "தமிழ்செல்வி முருகன்", college: "CEG Chennai", role: "Speaker" },
  { script: "od", language: "Odia", nameEn: "Subhashree Mohanty", nameNative: "ସୁଭଶ୍ରୀ ମହାନ୍ତି", college: "NIT Rourkela", role: "Volunteer" },
  { script: "hi", language: "Hindi", nameEn: "Aaradhya Tripathi", nameNative: "आराध्या त्रिपाठी", college: "BHU Varanasi", role: "Participant" },
  { script: "bn", language: "Bengali", nameEn: "Debjyoti Chattopadhyay", nameNative: "দেবজ্যোতি চট্টোপাধ্যায়", college: "Jadavpur University", role: "Judge" },
  { script: "te", language: "Telugu", nameEn: "Sai Charan Reddy", nameNative: "సాయి చరణ్ రెడ్డి", college: "IIIT Hyderabad", role: "Participant" },
  { script: "kn", language: "Kannada", nameEn: "Chaitra Gowda", nameNative: "ಚೈತ್ರ ಗೌಡ", college: "RVCE Bengaluru", role: "Organiser" },
  { script: "ml", language: "Malayalam", nameEn: "Anjali Nair", nameNative: "അഞ്ജലി നായർ", college: "CET Trivandrum", role: "Mentor" },
  { script: "gu", language: "Gujarati", nameEn: "Hetal Patel", nameNative: "હેતલ પટેલ", college: "LD College, Ahmedabad", role: "Participant" },
  { script: "pa", language: "Punjabi", nameEn: "Gurpreet Kaur", nameNative: "ਗੁਰਪ੍ਰੀਤ ਕੌਰ", college: "PEC Chandigarh", role: "Volunteer" },
];

export const EVENT_NAME = "Hack Sangam 2026";
export const ISSUER = "Issued by Hack Sangam organising team";

export interface Step {
  title: string;
  body: string;
  product: string;
}

export const STEPS: Step[] = [
  {
    title: "The organiser describes the badge",
    body: "One line is enough: \u201Cblue badge for mentors with name, college and role.\u201D PRAMAAN builds the template and gives back a link to share with participants.",
    product: "Sarvam 105B",
  },
  {
    title: "The participant speaks, or uploads a letter",
    body: "No login. Twenty seconds in any of ten languages, mixed with English if that is how they talk. An admission letter works too, and we do not keep the file.",
    product: "Saaras and Document AI",
  },
  {
    title: "The card is read back aloud",
    body: "The holder hears their own name and details, in their language, and fixes anything wrong by saying it again. Only the corrected field changes.",
    product: "Bulbul and Mayura",
  },
  {
    title: "The organiser checks what was flagged",
    body: "If the spoken name and the document disagree, or a second model reads a field differently, the card waits in a review queue with the reason next to it.",
    product: "Sarvam Prism and Token Factory",
  },
  {
    title: "A dual-script card with a QR",
    body: "The name is printed in English and in the holder\u2019s own script. The QR holds a random id and nothing else. Scanning it shows the issuer and live status, and speaks the name.",
    product: "Mayura and Bulbul",
  },
  {
    title: "A post that is ready to share",
    body: "Turn the badge over. A caption in English and the holder\u2019s language, and a share image with the id number and QR left out, for LinkedIn, X and WhatsApp.",
    product: "Sarvam 105B and Mayura",
  },
];

export interface Product {
  id: string;
  name: string;
  group: "core" | "addon";
  does: string;
  // What the participant loses when this product is switched off.
  without: string;
}

export const PRODUCTS: Product[] = [
  { id: "saaras", name: "Saaras", group: "core", does: "Hears the participant", without: "Nobody is listening. Details go back to a typed form." },
  { id: "docai", name: "Document AI", group: "core", does: "Reads the admission letter", without: "Letters are retyped by a volunteer." },
  { id: "105b", name: "Sarvam 105B", group: "core", does: "Turns speech into card fields", without: "A transcript stays a paragraph. No fields, no template, no caption." },
  { id: "mayura", name: "Mayura", group: "core", does: "Writes the name in its own script", without: "The card is English only." },
  { id: "prism", name: "Sarvam Prism", group: "core", does: "Checks spoken name against the document", without: "Mismatches reach print unchecked." },
  { id: "bulbul", name: "Bulbul", group: "core", does: "Speaks the card back", without: "Nobody hears their name before it is printed, or after." },
  { id: "tokenfactory", name: "Token Factory", group: "addon", does: "Second model reads the same fields", without: "One model\u2019s mistake has no second reader." },
  { id: "dictate", name: "Dictate", group: "addon", does: "Organiser speaks a whole roster", without: "Rosters are pasted from a spreadsheet." },
  { id: "studio", name: "Content Studio", group: "addon", does: "Says the name in the holder\u2019s voice", without: "The verify page uses a stock voice." },
  { id: "agents", name: "Voice Agents", group: "addon", does: "Answers \u201Cis my card approved?\u201D", without: "Participants message the organiser instead." },
  { id: "cowork", name: "Cowork", group: "addon", does: "Approves cards from chat", without: "Approvals happen only in the dashboard." },
];

// What the sample card holds when Sarvam 105B is off and nothing turns the
// capture into fields. Speech wins when both inputs are on. Null means
// nothing was captured at all.
export const RAW_SPOKEN =
  "\u201Cmy name is tamizhselvi murugan i am from ceg chennai i am speaking today\u201D";
export const RAW_LETTER =
  "ADMISSION LETTER. Name of candidate: TAMILSELVI MURUGAN. College of Engineering Guindy, Chennai.";

export function rawCapture(saarasOn: boolean, docaiOn: boolean): string | null {
  if (saarasOn) return RAW_SPOKEN;
  if (docaiOn) return RAW_LETTER;
  return null;
}

// Text alternative for the badge picture at each walkthrough step. Phase -1
// is the finished badge in the hero, 0 to 5 are the six steps.
export function badgeLabel(phase: number, holder: SampleHolder): string {
  const who = `${holder.nameEn}, ${holder.role}`;
  const both = `with the name in English and in ${holder.language}`;
  switch (phase) {
    case 0:
      return `Empty badge template for a ${holder.role}, with no name on it yet`;
    case 1:
      return "Badge listening to the participant: a sound wave where the name will go";
    case 2:
      return `Badge for ${who}, ${both}, being read back aloud`;
    case 3:
      return `Badge for ${who}, ${both}, marked approved by the organiser`;
    case 4:
      return `Badge for ${who}, ${both}, approved, with a QR code added`;
    case 5:
      return `Share image for ${who}, ${both}, without the QR code or id number`;
    default:
      return `Sample badge for ${who}, ${both}, approved, with a QR code`;
  }
}

// The hero badge changes holder on a timer, then stops after this many full
// passes through HOLDERS.
export const HOLDER_ROTATION_MS = 2800;
export const HOLDER_ROTATION_CYCLES = 2;

export const ROUTES = {
  organiser: "/app/organiser",
  demo: "/participate/demo",
  scoreboard: "/agnipariksha",
} as const;

// Wording for the Agnipariksha teaser. The stats route is not built yet, so
// these accept missing, null or non-numeric values and never print "null%"
// or a made-up zero.
export const NO_DATA_YET = "Not enough data yet";

function count(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : null;
}

/** Gap Number sentence, or the no-data line when no "Say" output was rejected yet. */
export function gapNumberLine(percent: unknown): string {
  const value = count(percent);
  if (value === null) return `Gap number: ${NO_DATA_YET.toLowerCase()}.`;
  const shown = Math.round(Math.min(value, 100) * 10) / 10;
  return `Gap number: ${shown}% of the pronunciations the owner rejected had passed the automatic check.`;
}

/**
 * Score line for one test. Counts against the names the owner has judged
 * (`ownerJudged`) when the route sends it, else against `total`.
 */
export function stepScoreLine(
  row: { total?: unknown; ownerPassed?: unknown; ownerJudged?: unknown } | null | undefined
): string {
  if (!row) return NO_DATA_YET;
  const passed = count(row.ownerPassed);
  const judged = count(row.ownerJudged) ?? count(row.total);
  if (passed === null || judged === null || judged === 0) return NO_DATA_YET;
  return `${Math.min(passed, judged)} of ${judged} accepted by the owner`;
}
