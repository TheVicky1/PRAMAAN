import { existsSync, readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import HomePage from "@/app/page";
import { AgniparikshaSection, outcome } from "@/components/marketing/AgniparikshaSection";
import { JUDGE_CLIPS } from "@/components/marketing/judge-clips";
import { OrganiserSection } from "@/components/marketing/OrganiserSection";

const html = (component: () => React.ReactNode) => renderToStaticMarkup(createElement(component));

describe("Landing page layers", () => {
  it("shows posting, badges, organisers and Agnipariksha, in that order", () => {
    const page = html(HomePage);
    const places = ["share", "languages", "organisers", "agnipariksha", "sarvam"].map((id) => page.indexOf(`id="${id}"`));
    expect(places).not.toContain(-1);
    expect(places).toEqual([...places].sort((a, b) => a - b));
  });

  it("names the four tests and links to both Agnipariksha pages", () => {
    const section = html(AgniparikshaSection);
    for (const test of ["Hear", "Read", "Write", "Say"]) expect(section).toContain(`>${test}</dt>`);
    expect(section).toContain('href="/agnipariksha/submit"');
    expect(section).toContain('href="/agnipariksha"');
  });

  it("asks people to listen before they judge", () => {
    expect(html(AgniparikshaSection).match(/ disabled=""/g)).toHaveLength(2);
  });

  it("shows exactly what our own test recorded for each clip", () => {
    const { results } = JSON.parse(readFileSync("docs/Mahak/break-test/results.json", "utf8"));
    const answers: { text: string; ok: boolean; clip?: string }[] = results.flatMap((row: { answers: [] }) => row.answers);
    for (const clip of JUDGE_CLIPS) {
      const file = clip.src.split("/").pop();
      const answer = answers.find((item) => item.clip === `clips/${file}`);
      expect(answer?.text).toContain(clip.heard);
      expect(answer?.ok).toBe(clip.passed);
      expect(existsSync(`public${clip.src}`)).toBe(true);
    }
  });

  it("mentions the Gap Number only when the owner rejects what the check passed", () => {
    expect(outcome(false, true)).toContain("Gap Number");
    for (const [accepted, passed] of [[true, true], [false, false], [true, false]]) {
      expect(outcome(accepted, passed)).not.toContain("Gap Number");
    }
  });

  it("names the issuer on the organiser's sample badge", () => {
    const section = html(OrganiserSection);
    expect(section.match(/Issued by/g)).toHaveLength(1);
    expect(section).toContain('href="/app/organiser"');
  });
});
