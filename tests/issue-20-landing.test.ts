import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import HomePage from "@/app/page";
import { LanguageShowcase } from "@/components/marketing/LanguageShowcase";
import { SafetySection } from "@/components/marketing/SafetySection";
import { SarvamSection } from "@/components/marketing/SarvamSection";
import { SharePost } from "@/components/marketing/SharePost";
import { LOST_CHECKS, SARVAM_TOOLS } from "@/components/marketing/sarvam-tools";

const html = (component: () => React.ReactNode) => renderToStaticMarkup(createElement(component));

describe("Issue #20 landing page", () => {
  it("lists eleven different Sarvam tools, each with what is lost without it", () => {
    expect(new Set(SARVAM_TOOLS.map((tool) => tool.id)).size).toBe(11);
    for (const tool of SARVAM_TOOLS) {
      expect(tool.does).not.toBe("");
      expect(tool.without).not.toBe("");
    }
  });

  it("offers every tool in the section, with one taken away", () => {
    const section = html(SarvamSection);
    expect(section.match(/type="radio"/g)).toHaveLength(11);
    expect(section.match(/checked=""/g)).toHaveLength(1);
    expect(section).toContain("No Hindi name");
    expect(section).not.toContain("ऐश्वर्या");
  });

  it("does not tick a check that needs the missing tool", () => {
    const lost = (id: string) => {
      const part = SARVAM_TOOLS.find((tool) => tool.id === id)?.part;
      return part ? LOST_CHECKS[part] : [];
    };
    expect(lost("105b")).toEqual(["letter", "match", "voice"]);
    expect(lost("saaras")).toEqual(["match"]);
    expect(lost("document-ai")).toEqual(["letter", "match"]);
    expect(lost("prism")).toEqual(["match"]);
    expect(lost("bulbul")).toEqual(["voice"]);
    expect(lost("mayura")).toEqual([]);
  });

  it("says that Voice Agents is not finished", () => {
    expect(SARVAM_TOOLS.find((tool) => tool.id === "voice-agents")?.does).toContain("still building");
  });

  it("names the issuer on every sample badge", () => {
    expect(html(LanguageShowcase).match(/Issued by/g)).toHaveLength(1);
    expect(html(SarvamSection).match(/Issued by/g)).toHaveLength(1);
    // The share section shows posts, and a post must not look like a badge.
    expect(html(SharePost)).not.toContain("Issued by");
  });

  it("says how long Sarvam keeps an uploaded letter", () => {
    expect(html(SafetySection)).toContain("may keep a copy for up to 8 days");
  });

  it("puts the Sarvam section on the page", () => {
    expect(html(HomePage)).toContain('id="sarvam"');
  });
});
