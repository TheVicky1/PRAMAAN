import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import PlatformStartPage from "@/app/app/page";
import { PLATFORM_LINKS } from "@/components/app/platform-links";
import { FaqFooter } from "@/components/marketing/FaqFooter";
import { LanguageShowcase } from "@/components/marketing/LanguageShowcase";
import { SafetySection } from "@/components/marketing/SafetySection";
import { LANGUAGE_SAMPLES } from "@/components/marketing/language-samples";
import { SUPPORTED_LANGUAGES } from "@/types/pramaan";

const SCRIPT_PATTERNS: Record<string, RegExp> = {
  Devanagari: /^\p{Script=Devanagari}+$/u,
  Tamil: /^\p{Script=Tamil}+$/u,
  Telugu: /^\p{Script=Telugu}+$/u,
  Kannada: /^\p{Script=Kannada}+$/u,
  Malayalam: /^\p{Script=Malayalam}+$/u,
  Bengali: /^\p{Script=Bengali}+$/u,
  Gujarati: /^\p{Script=Gujarati}+$/u,
  Gurmukhi: /^\p{Script=Gurmukhi}+$/u,
  Odia: /^\p{Script=Oriya}+$/u,
};

describe("Issue #15 marketing sections", () => {
  it.each(SUPPORTED_LANGUAGES)(
    "writes the $englishName sample name entirely in $scriptName",
    ({ code, scriptName }) => {
      for (const part of LANGUAGE_SAMPLES[code].nameNative) {
        expect(part).toMatch(SCRIPT_PATTERNS[scriptName]);
      }
    }
  );

  it("never lists the correct spelling as a misspelling", () => {
    for (const sample of Object.values(LANGUAGE_SAMPLES)) {
      expect(sample.misspellings).not.toContain(sample.nameEn[0]);
    }
  });

  it("offers all 10 languages with exactly one selected", () => {
    const html = renderToStaticMarkup(createElement(LanguageShowcase));
    expect(html.match(/type="radio"/g)).toHaveLength(10);
    expect(html.match(/checked=""/g)).toHaveLength(1);
    for (const { nativeName } of SUPPORTED_LANGUAGES) {
      expect(html).toContain(nativeName);
    }
  });

  it("exposes the anchors used by the site navigation", () => {
    expect(renderToStaticMarkup(createElement(LanguageShowcase))).toContain('id="languages"');
    expect(renderToStaticMarkup(createElement(SafetySection))).toContain('id="safety"');
    expect(renderToStaticMarkup(createElement(FaqFooter))).toContain('id="faq"');
  });

  it("covers all four safety guarantees and the required footer links", () => {
    const safety = renderToStaticMarkup(createElement(SafetySection));
    expect(safety.match(/<h3/g)).toHaveLength(4);

    const footer = renderToStaticMarkup(createElement(FaqFooter));
    for (const href of [
      "https://github.com/TheVicky1/PRAMAAN",
      "/agnipariksha",
      "/app/organiser",
      "/participate/demo",
    ]) {
      expect(footer).toContain(`href="${href}"`);
    }
  });

  it("links the platform start page to every platform area", () => {
    const html = renderToStaticMarkup(createElement(PlatformStartPage));
    for (const { href, label } of PLATFORM_LINKS) {
      expect(html).toContain(`href="${href}"`);
      expect(html).toContain(label);
    }
  });
});
