import { dbQuery } from "@/lib/db/pool";
import {
  SUPPORTED_LANGUAGES,
  type AgniparikshaLanguageStats,
  type AgniparikshaStatsResponse,
  type AgniparikshaStep,
  type LanguageCode,
} from "@/types/pramaan";
import { gapNumberPercent } from "./gap";

export const STEP_ORDER: readonly AgniparikshaStep[] = ["hear", "read", "write", "say"];

const MAX_EXAMPLES = 50;

interface CountRow {
  language_code: LanguageCode;
  step: AgniparikshaStep;
  total: number;
  auto_passed: number;
  owner_passed: number;
  owner_judged: number;
  rejected_but_auto_passed: number;
}

interface ExampleRow {
  expected_en: string;
  expected_native: string;
  language_code: LanguageCode;
  step: AgniparikshaStep;
  model_output: string;
  accepted_respelling: string | null;
}

// A failed Sarvam call writes no row, so these are only real model answers.
const COUNTS_SQL = `
  SELECT v.native_language AS language_code, r.step,
         count(*)::int AS total,
         (count(*) FILTER (WHERE r.auto_passed))::int AS auto_passed,
         (count(*) FILTER (WHERE r.owner_passed))::int AS owner_passed,
         count(r.owner_passed)::int AS owner_judged,
         (count(*) FILTER (WHERE r.owner_passed = false AND r.auto_passed))::int
           AS rejected_but_auto_passed
  FROM agnipariksha_results r
  JOIN agnipariksha_items i ON i.id = r.item_id
  JOIN agnipariksha_volunteers v ON v.id = i.volunteer_id
  GROUP BY v.native_language, r.step`;

const ITEMS_SQL = "SELECT count(DISTINCT item_id)::int AS total FROM agnipariksha_results";

// One volunteer's consent does not cover their parents or their address. A
// recording can also hold more than the name, so long transcripts and ones
// with a number in them stay private.
const EXAMPLES_SQL = `
  SELECT i.expected_en, i.expected_native, v.native_language AS language_code,
         r.step, r.model_output,
         CASE WHEN r.respelling_accepted THEN r.suggested_respelling END AS accepted_respelling
  FROM agnipariksha_results r
  JOIN agnipariksha_items i ON i.id = r.item_id
  JOIN agnipariksha_volunteers v ON v.id = i.volunteer_id
  WHERE v.consent_publish_name = true
    AND i.item_type IN ('own_name', 'surname', 'hometown', 'college')
    AND CASE WHEN r.step = 'say' THEN r.owner_passed = false ELSE NOT r.auto_passed END
    AND char_length(r.model_output)
        <= greatest(char_length(i.expected_en), char_length(i.expected_native)) + 30
    AND r.model_output !~ '[0-9]{4}'
  ORDER BY r.respelling_accepted DESC, r.created_at DESC, r.id
  LIMIT ${MAX_EXAMPLES}`;

/** The only source of public numbers: the page, the stats route and the report all use it. */
export async function loadStats(): Promise<AgniparikshaStatsResponse> {
  const [counts, items, examples] = await Promise.all([
    dbQuery<CountRow>(COUNTS_SQL),
    dbQuery<{ total: number }>(ITEMS_SQL),
    dbQuery<ExampleRow>(EXAMPLES_SQL),
  ]);

  const byLanguage: AgniparikshaLanguageStats[] = SUPPORTED_LANGUAGES.flatMap(({ code }) =>
    STEP_ORDER.flatMap((step) =>
      counts.rows
        .filter((row) => row.language_code === code && row.step === step)
        .map((row) => ({
          languageCode: code,
          step,
          total: row.total,
          autoPassed: row.auto_passed,
          ownerPassed: row.owner_passed,
          ownerJudged: row.owner_judged,
        }))
    )
  );

  const sum = (rows: CountRow[], key: "total" | "auto_passed" | "owner_passed" | "owner_judged" | "rejected_but_auto_passed") =>
    rows.reduce((total, row) => total + row[key], 0);
  const byStep = STEP_ORDER.map((step) => {
    const rows = counts.rows.filter((row) => row.step === step);
    return {
      step,
      total: sum(rows, "total"),
      autoPassed: sum(rows, "auto_passed"),
      ownerPassed: sum(rows, "owner_passed"),
      ownerJudged: sum(rows, "owner_judged"),
    };
  });

  const sayRows = counts.rows.filter((row) => row.step === "say");
  const rejected = sum(sayRows, "owner_judged") - sum(sayRows, "owner_passed");
  return {
    totalItems: items.rows[0]?.total ?? 0,
    gapNumberPercent: gapNumberPercent(rejected, sum(sayRows, "rejected_but_auto_passed")),
    byStep,
    byLanguage,
    consentedExamples: examples.rows.map((row) => ({
      originalName: row.expected_en,
      expectedNative: row.expected_native,
      languageCode: row.language_code,
      step: row.step,
      modelOutput: row.model_output,
      acceptedRespelling: row.accepted_respelling,
    })),
  };
}

export function percent(part: number, whole: number): number | null {
  return whole === 0 ? null : Math.round((part / whole) * 100);
}
