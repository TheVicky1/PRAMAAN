import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import EventNotFound from "@/app/participate/[eventId]/not-found";
import sitemap from "@/app/sitemap";
import CardNotFound from "@/app/verify/[cardId]/not-found";
import { LanguageShowcase } from "@/components/marketing/LanguageShowcase";
import { clearYatraCache, visitStop } from "@/lib/yatra/engine";
import { siteMetadata as metadata } from "@/lib/site-metadata";
import { STOP_BY_ID } from "@/lib/yatra/stops";

describe("pages anyone can open", () => {
  it("give a pasted link a picture", () => {
    expect(JSON.stringify(metadata.openGraph)).toContain("/art/share.jpg");
    expect(metadata.twitter).toMatchObject({ card: "summary_large_image" });
    expect(String(metadata.title)).not.toMatch(/ID card/i);
    expect(sitemap().map((page) => new URL(page.url).pathname)).toEqual(expect.arrayContaining(["/", "/post", "/yatra"]));
  });

  it.each([["a card", CardNotFound], ["an event", EventNotFound]])("give a way back when %s is not found", (_, Page) => {
    expect(renderToStaticMarkup(Page())).toContain('href="/app"');
  });

  it("say which language each language name is in", () => {
    const html = renderToStaticMarkup(createElement(LanguageShowcase));
    expect(html).toContain('<span lang="or"');
    expect(html.split('<span lang="').length - 1).toBeGreaterThanOrEqual(10);
  });
});

describe("a stop on the name journey", () => {
  const amritsar = STOP_BY_ID.get("amritsar")!;
  const sarvam = (native: string) =>
    vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
      if (new URL(url).pathname === "/text-to-speech") return Response.json({ audios: ["UklGRg=="] });
      return Response.json({ transliterated_text: JSON.parse(String(init.body)).target_language_code === "en-IN" ? "Tejasvi Gulhane" : native });
    });

  beforeEach(() => {
    vi.stubEnv("SARVAM_API_KEY", "test-key");
    clearYatraCache();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("does not show a name with English letters left in it", async () => {
    sarvam("ਤੇਜਸਵੀ ਗੁਲਹane");
    await expect(visitStop("Tejaswini Kulkarni", amritsar)).rejects.toThrow("no_transliteration");
  });

  it("shows a name that is all in the local script", async () => {
    sarvam("ਤੇਜਸਵੀ ਗੁਲਹਾਨੇ");
    expect((await visitStop("Tejaswini Kulkarni", amritsar)).native).toBe("ਤੇਜਸਵੀ ਗੁਲਹਾਨੇ");
  });
});
