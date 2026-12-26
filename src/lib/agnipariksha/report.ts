import {
  LANGUAGE_BY_CODE,
  type AgniparikshaStatsResponse,
  type AgniparikshaStep,
} from "@/types/pramaan";
import { STEP_ORDER, percent } from "./stats";

type Example = AgniparikshaStatsResponse["consentedExamples"][number];

export interface ReportFinding {
  step: AgniparikshaStep;
  product: string;
  whatWeTried: string;
  whatHappened: string;
  whatWeExpected: string;
  suggestedFix: string;
  examples: Example[];
}

export interface FeedbackReport {
  title: string;
  generatedAt: string;
  namesTested: number;
  gapNumberPercent: number | null;
  findings: ReportFinding[];
  limits: string[];
}

const STEP_TEXT: Record<AgniparikshaStep, { product: string; tried: string; expected: string; fix: string }> = {
  hear: {
    product: "Saaras (speech to text)",
    tried: "We sent each owner's own recording of the name, with the language set and no hint of the name.",
    expected: "The transcript contains the name as its owner spells it, in their script or in English.",
    fix: "Return a few likely spellings for a personal name, so an app can ask the owner to pick one.",
  },
  read: {
    product: "Document AI",
    tried: "We sent a photo of a printed letter with the names in the owner's script.",
    expected: "Each name is read exactly as it is printed.",
    fix: "Give a confidence score for each name field, so an app knows which ones to ask about.",
  },
  write: {
    product: "Mayura (transliteration)",
    tried: "We sent the English spelling and asked for the owner's script.",
    expected: "The spelling the owner uses for their own name.",
    fix: "Return more than one spelling for a personal name. English letters do not show vowel length or which consonant is meant.",
  },
  say: {
    product: "Bulbul (text to speech)",
    tried: "We sent the name in the owner's script, and the owner listened to the clip.",
    expected: "The owner says: that is my name.",
    fix: "Use the respellings that owners accepted as test cases for how Bulbul says names.",
  },
};

function share(part: number, whole: number): string {
  return `${part} of ${whole} (${percent(part, whole)}%)`;
}

/** Steps with no results are left out: we report only what we tested. */
export function buildReport(stats: AgniparikshaStatsResponse, now: Date): FeedbackReport {
  const findings = STEP_ORDER.flatMap((step): ReportFinding[] => {
    const row = stats.byStep.find((s) => s.step === step);
    if (!row || row.total === 0) return [];
    const text = STEP_TEXT[step];
    let happened = `${share(row.autoPassed, row.total)} passed our automatic spelling check.`;
    let failures = row.total - row.autoPassed;
    if (step === "say") {
      failures = row.ownerJudged - row.ownerPassed;
      happened +=
        row.ownerJudged === 0
          ? " No owner has listened yet."
          : ` Owners accepted ${share(row.ownerPassed, row.ownerJudged)} of the clips they heard.`;
      if (stats.gapNumberPercent !== null) {
        happened += ` Of the clips owners rejected, ${stats.gapNumberPercent}% had passed the automatic check.`;
      }
    }
    return [
      {
        step,
        product: text.product,
        whatWeTried: text.tried,
        whatHappened: happened,
        whatWeExpected: text.expected,
        suggestedFix: failures > 0 ? text.fix : "None. We have not found a failure in this test so far.",
        examples: stats.consentedExamples.filter((e) => e.step === step),
      },
    ];
  });
  return {
    title: "Agnipariksha: feedback for Sarvam AI",
    generatedAt: now.toISOString(),
    namesTested: stats.totalItems,
    gapNumberPercent: stats.gapNumberPercent,
    findings,
    limits: [
      "Volunteers chose to take part, so this is not a random sample.",
      "The automatic check is strict: a different spelling that sounds the same counts as a miss.",
      "Only the Say test is judged by the owner of the name.",
      "Examples come only from volunteers who agreed to be named. Parents' names and addresses are never shown.",
    ],
  };
}

/** Names are typed by volunteers, so they must not be able to add Markdown or HTML. */
function plain(text: string): string {
  return text.replace(/\s+/g, " ").trim().replace(/[\\`*_{}[\]()<>#|!~&]/g, "\\$&");
}

function exampleLine(example: Example): string {
  const language = LANGUAGE_BY_CODE[example.languageCode]?.englishName ?? example.languageCode;
  const name = `${plain(example.originalName)} / ${plain(example.expectedNative)} (${language})`;
  if (example.step !== "say") return `- ${name}: got "${plain(example.modelOutput)}"`;
  const fix = example.acceptedRespelling
    ? `Accepted respelling: "${plain(example.acceptedRespelling)}"`
    : "No respelling accepted yet";
  return `- ${name}: the owner rejected the clip. Saaras heard it as "${plain(example.modelOutput)}". ${fix}.`;
}

export function reportMarkdown(report: FeedbackReport): string {
  const lines = [
    `# ${report.title}`,
    "",
    `Made on ${report.generatedAt.slice(0, 10)}. Names tested: ${report.namesTested}.`,
    "",
  ];
  if (report.findings.length === 0) lines.push("No results yet.", "");
  for (const finding of report.findings) {
    lines.push(
      `## ${finding.product}`,
      "",
      `**What we tried:** ${finding.whatWeTried}`,
      "",
      `**What happened:** ${finding.whatHappened}`,
      "",
      `**What we expected:** ${finding.whatWeExpected}`,
      "",
      `**Suggested fix:** ${finding.suggestedFix}`,
      ""
    );
    if (finding.examples.length > 0) {
      lines.push("Examples, shared with permission:", "", ...finding.examples.map(exampleLine), "");
    }
  }
  lines.push("## Limits", "", ...report.limits.map((limit) => `- ${limit}`), "");
  return lines.join("\n");
}
