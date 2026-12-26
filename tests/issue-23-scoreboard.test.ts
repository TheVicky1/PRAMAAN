import { afterEach, describe, expect, it, vi } from "vitest";
import { GET as getReport } from "@/app/api/agnipariksha/report/route";
import { GET as getStats } from "@/app/api/agnipariksha/stats/route";
import { buildReport, reportMarkdown } from "@/lib/agnipariksha/report";
import { loadStats, percent } from "@/lib/agnipariksha/stats";
import * as poolModule from "@/lib/db/pool";

const count = (language_code: string, step: string, numbers: number[]) => ({
  language_code,
  step,
  total: numbers[0],
  auto_passed: numbers[1],
  owner_passed: numbers[2],
  owner_judged: numbers[3],
  rejected_but_auto_passed: numbers[4],
});

const COUNTS = [
  count("od-IN", "say", [4, 3, 1, 3, 1]),
  count("hi-IN", "say", [6, 5, 4, 5, 1]),
  count("hi-IN", "write", [6, 2, 0, 0, 0]),
];

const EXAMPLE = {
  expected_en: "Asha <img src=x>",
  expected_native: "आशा",
  language_code: "hi-IN",
  step: "say",
  model_output: "a|b\n# heading",
  accepted_respelling: "आ शा",
};

function mockStats(counts: unknown[], total: number, examples: unknown[] = []) {
  const queries: string[] = [];
  vi.spyOn(poolModule, "dbQuery").mockImplementation((async (sql: string) => {
    queries.push(sql);
    if (sql.includes("GROUP BY")) return { rows: counts };
    if (sql.includes("count(DISTINCT")) return { rows: [{ total }] };
    return { rows: examples };
  }) as unknown as typeof poolModule.dbQuery);
  return queries;
}

afterEach(() => vi.restoreAllMocks());

describe("Agnipariksha stats", () => {
  it("adds languages together for each step and works out the Gap Number", async () => {
    mockStats(COUNTS, 10);
    const stats = await loadStats();
    expect(stats.totalItems).toBe(10);
    expect(stats.byStep).toEqual([
      { step: "hear", total: 0, autoPassed: 0, ownerPassed: 0, ownerJudged: 0 },
      { step: "read", total: 0, autoPassed: 0, ownerPassed: 0, ownerJudged: 0 },
      { step: "write", total: 6, autoPassed: 2, ownerPassed: 0, ownerJudged: 0 },
      { step: "say", total: 10, autoPassed: 8, ownerPassed: 5, ownerJudged: 8 },
    ]);
    // 3 rejected, 2 of them had passed the automatic check.
    expect(stats.gapNumberPercent).toBe(66.7);
    expect(stats.byLanguage.map((r) => `${r.languageCode} ${r.step}`)).toEqual([
      "hi-IN write",
      "hi-IN say",
      "od-IN say",
    ]);
  });

  it("gives null, not 0%, while no owner has rejected a clip", async () => {
    mockStats([count("hi-IN", "say", [2, 2, 2, 2, 0])], 2);
    expect((await loadStats()).gapNumberPercent).toBeNull();
    expect(percent(0, 0)).toBeNull();
  });

  it("asks only for examples that people agreed to publish", async () => {
    const queries = mockStats([], 0);
    await loadStats();
    const examples = queries.find((q) => q.includes("expected_native")) ?? "";
    expect(examples).toContain("v.consent_publish_name = true");
    expect(examples).toContain("i.item_type IN ('own_name', 'surname', 'hometown', 'college')");
  });

  it("answers 503 without details when the database is down", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(poolModule, "dbQuery").mockRejectedValue(new Error("secret host"));
    for (const res of [await getStats(), await getReport(new Request("http://x/api"))]) {
      expect(res.status).toBe(503);
      expect(await res.text()).not.toContain("secret host");
    }
  });
});

describe("Sarvam feedback report", () => {
  it("has the four parts for each tested step and skips untested steps", async () => {
    mockStats(COUNTS, 10, [EXAMPLE]);
    const markdown = reportMarkdown(buildReport(await loadStats(), new Date("2026-12-28T00:00:00Z")));
    expect(markdown.match(/\*\*What we tried:\*\*/g)).toHaveLength(2);
    expect(markdown.match(/\*\*What happened:\*\*/g)).toHaveLength(2);
    expect(markdown.match(/\*\*What we expected:\*\*/g)).toHaveLength(2);
    expect(markdown.match(/\*\*Suggested fix:\*\*/g)).toHaveLength(2);
    expect(markdown).not.toContain("Document AI");
    expect(markdown).toContain("Owners accepted 5 of 8 (63%)");
    expect(markdown).toContain("66.7% had passed");
  });

  it("does not let a typed name add HTML or a heading", async () => {
    mockStats(COUNTS, 10, [EXAMPLE]);
    const markdown = reportMarkdown(buildReport(await loadStats(), new Date()));
    expect(markdown).not.toMatch(/(?<!\\)<img/);
    expect(markdown).not.toMatch(/^# heading/m);
  });

  it("suggests no fix when nothing failed", async () => {
    mockStats([count("hi-IN", "say", [2, 2, 2, 2, 0])], 2);
    const report = buildReport(await loadStats(), new Date());
    expect(report.findings[0].suggestedFix).toContain("not found a failure");
  });

  it("downloads as Markdown or JSON and refuses other formats", async () => {
    mockStats(COUNTS, 10);
    const md = await getReport(new Request("http://x/api"));
    expect(md.headers.get("content-disposition")).toContain("agnipariksha-sarvam-feedback.md");
    const json = await getReport(new Request("http://x/api?format=json"));
    expect((await json.json()).namesTested).toBe(10);
    expect((await getReport(new Request("http://x/api?format=pdf"))).status).toBe(400);
  });
});
