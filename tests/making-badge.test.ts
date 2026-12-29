import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { DOING, MakingBadge, YOUR_NAME, type Doing } from "@/components/participate/MakingBadge";
import type { BadgeHolder } from "@/components/organiser/BadgePreview";
import type { PublicEvent } from "@/lib/events/public-event";
import { SUPPORTED_LANGUAGES } from "@/types/pramaan";

const event = {
  id: "11111111-1111-4111-8111-111111111111", name: "Vaigai Hackathon", issuerName: "Vaigai Labs", logoUrl: null, hashtag: null, socialHandles: null,
  themeConfig: { primaryColor: "#d41960", accentColor: "#ffffff", badgeStyle: "naam", fields: ["name", "college"] },
} as PublicEvent;
const holder: BadgeHolder = { languageCode: "ta-IN", fullNameEn: "Ezhil Murugan", fullNameNative: "எழில் முருகன்", fields: { college: "Govt. Arts College" } };
const draw = (doing: Doing, who: BadgeHolder | null = null) =>
  renderToStaticMarkup(h(MakingBadge, { event, language: "ta-IN", doing, holder: who }));

describe("the page while a badge is being made", () => {
  it("has the words for every language", () => {
    for (const { code } of SUPPORTED_LANGUAGES) expect(YOUR_NAME[code].trim(), code).not.toBe("");
  });

  it("shows the event's own badge, starting in the person's language, and no made-up person", () => {
    const html = draw("voice");
    expect(html).toContain("Vaigai Hackathon");
    expect(html).toContain(YOUR_NAME["ta-IN"]);
    expect(html).toContain("Your name");
    expect(html).not.toContain("Ezhil Murugan");
  });

  it("keeps the real name on it while the badge is changed or sent", () => {
    const html = draw("send", holder);
    expect(html).toContain("Ezhil Murugan");
    expect(html).not.toContain("Your name");
  });

  it("says what is happening, and keeps the moving picture away from screen readers", () => {
    for (const doing of Object.keys(DOING) as Doing[]) {
      const [words, picture] = draw(doing).split('aria-hidden="true" inert');
      expect(words).toContain(DOING[doing]);
      expect(picture).toContain("Vaigai Hackathon");
    }
  });
});
