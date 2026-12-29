import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Scoreboard } from "@/components/agnipariksha/Scoreboard";
import { STEP_ORDER } from "@/lib/agnipariksha/stats";

const page = (totalItems: number) =>
  renderToStaticMarkup(
    createElement(Scoreboard, {
      stats: {
        totalItems,
        gapNumberPercent: null,
        byStep: STEP_ORDER.map((step) => ({ step, total: totalItems, autoPassed: totalItems, ownerPassed: 0, ownerJudged: 0 })),
        byLanguage: [],
        consentedExamples: [],
      },
    })
  );

describe("the scoreboard page", () => {
  it.each([0, 3])("asks for names and explains the four tests with %i names in", (totalItems) => {
    const html = page(totalItems);
    expect(html).toContain('href="/agnipariksha/submit"');
    expect(html).toContain('href="/"');
    for (const name of ["Hear", "Read", "Write", "Say"]) expect(html).toContain(`>${name}</h3>`);
  });

  it("shows no scores before there are results", () => {
    expect(page(0)).not.toContain("Passed the automatic check");
    expect(page(0)).not.toContain("The Gap Number");
    expect(page(3)).toContain("Passed the automatic check");
  });

  it("shows the practice run, clearly marked, only until a real name is tested", () => {
    const html = page(0);
    expect(html).toContain("Practice run: made-up names");
    expect(html).toContain("These are not real people, and no owner has judged them.");
    expect(html).toContain("No results are in yet.");
    expect(page(1)).not.toContain("Practice run");
    expect(page(1)).not.toContain("Neha Verma");
  });
});
