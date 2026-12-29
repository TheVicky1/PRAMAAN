import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { shareLinks } from "@/components/card/captions";
import { BadgeLanyard } from "@/components/organiser/BadgeLanyard";
import { BadgePreview } from "@/components/organiser/BadgePreview";
import { ThemeSchema } from "@/lib/events/theme";
import type { EventThemeConfig } from "@/types/pramaan";

vi.mock("next/navigation", () => ({
  usePathname: () => "/app/participant",
  useSearchParams: () => new URLSearchParams(),
}));

const BASE_THEME: EventThemeConfig = {
  primaryColor: "#7A1C1C",
  accentColor: "#D9A404",
  badgeStyle: "classic",
  fields: ["college", "role"],
  language: "hi-IN",
  hostName: "rydo",
};

describe("ThemeSchema badge layout, partner logos, and shareConfig validation", () => {
  it("accepts valid layout offsets, partner logos, and shareConfig", () => {
    const parsed = ThemeSchema.safeParse({
      ...BASE_THEME,
      partnerLogos: ["https://example.com/partner-1.png", "https://example.com/partner-2.png"],
      shareConfig: {
        linkedin: true,
        x: false,
        postMessage: "Excited to join Anvil Hackathon!",
      },
      layout: {
        logo: { x: 12, y: -8 },
        "partner-logo:0": { x: -24, y: 10 },
        name: { x: 0, y: 16, text: "Sample Preview Name" },
        "custom:tagline": { x: 0, y: 40, text: "Mentor Pass" },
      },
    });
    expect(parsed.success).toBe(true);
  });

  it("rejects out-of-bounds layout offsets and excessive partner logos", () => {
    const badOffset = ThemeSchema.safeParse({
      ...BASE_THEME,
      layout: { title: { x: 999, y: 0 } },
    });
    expect(badOffset.success).toBe(false);

    const tooManyLogos = ThemeSchema.safeParse({
      ...BASE_THEME,
      partnerLogos: Array.from({ length: 7 }, (_, i) => `https://example.com/p${i}.png`),
    });
    expect(tooManyLogos.success).toBe(false);
  });

  it("rejects SVG data URIs in partnerLogos", () => {
    const svgPartner = ThemeSchema.safeParse({
      ...BASE_THEME,
      partnerLogos: ["data:image/svg+xml;base64,PHN2Zz48L3N2Zz4="],
    });
    expect(svgPartner.success).toBe(false);
  });
});

describe("BadgePreview & BadgeLanyard (TEST_002 Fix #1)", () => {
  it("applies layout.name.text in preview mode when holder is absent", () => {
    const html = renderToStaticMarkup(
      createElement(BadgePreview, {
        issuerName: "rydo",
        event: {
          name: "Anvil Hackathon",
          logoUrl: null,
          themeConfig: {
            ...BASE_THEME,
            layout: { name: { x: 0, y: 0, text: "Preview Override Name" } },
          },
        },
      })
    );
    expect(html).toContain("Preview Override Name");
  });

  it("never lets layout.name.text overwrite a real participant's English name", () => {
    const html = renderToStaticMarkup(
      createElement(BadgePreview, {
        issuerName: "rydo",
        event: {
          name: "Anvil Hackathon",
          logoUrl: null,
          themeConfig: {
            ...BASE_THEME,
            layout: { name: { x: 10, y: -5, text: "Organiser Test Name" } },
          },
        },
        holder: {
          languageCode: "hi-IN",
          fullNameEn: "Vicky Milankumar Patel",
          fullNameNative: "विकी मिलनकुमार पटेल",
          fields: { college: "Scaler School of Technology", role: "Participant" },
        },
      })
    );
    expect(html).toContain("Vicky Milankumar Patel");
    expect(html).not.toContain("Organiser Test Name");
  });

  it("prefers a real participant's role over a preview role-tag override (TEST_003 Fix #2)", () => {
    const html = renderToStaticMarkup(
      createElement(BadgePreview, {
        issuerName: "rydo",
        event: {
          name: "Anvil Hackathon",
          logoUrl: null,
          themeConfig: {
            ...BASE_THEME,
            badgeStyle: "diagonal",
            layout: { "role-tag": { x: 0, y: 0, text: "VIP TEST" } },
          },
        },
        holder: {
          languageCode: "hi-IN",
          fullNameEn: "Vicky Milankumar Patel",
          fullNameNative: "विकी मिलनकुमार पटेल",
          fields: { college: "Scaler School of Technology", role: "Participant" },
        },
      })
    );
    expect(html).toContain("Participant");
    expect(html).not.toContain("VIP TEST");
  });

  it("renders footer QR block outside dimmed opacity-80 issuer wrapper on dark passes (TEST_003 Fix #3)", () => {
    const html = renderToStaticMarkup(
      createElement(BadgePreview, {
        issuerName: "rydo",
        event: {
          name: "Anvil Hackathon",
          logoUrl: null,
          themeConfig: { ...BASE_THEME, badgeStyle: "pass" },
        },
        footer: createElement("div", { "data-qr-footer": "yes" }, "Scan to check this card"),
      })
    );
    expect(html).toContain('data-qr-footer="yes"');
    expect(html).not.toMatch(/opacity-80[^>]*>[^<]*data-qr-footer/);
  });

  it("never stamps a sample role onto a real badge when the event has no role field", () => {
    for (const badgeStyle of ["naam", "diagonal", "stub", "pass"] as const) {
      const html = renderToStaticMarkup(
        createElement(BadgePreview, {
          issuerName: "rydo",
          event: {
            name: "Anvil Hackathon",
            logoUrl: null,
            themeConfig: {
              ...BASE_THEME,
              badgeStyle,
              fields: ["college"],
              layout: { "role-tag": { x: 0, y: 0, text: "VIP TEST" } },
            },
          },
          holder: {
            languageCode: "hi-IN",
            fullNameEn: "Vicky Milankumar Patel",
            fullNameNative: "विकी मिलनकुमार पटेल",
            fields: { college: "Scaler School of Technology" },
          },
        })
      );
      expect(html).not.toContain("Speaker");
      expect(html).not.toContain("VIP TEST");
      expect(html).not.toContain("Participant");
    }
  });

  it("hides the role tag when hideDetails is true", () => {
    const html = renderToStaticMarkup(
      createElement(BadgePreview, {
        issuerName: "rydo",
        hideDetails: true,
        event: {
          name: "Anvil Hackathon",
          logoUrl: null,
          themeConfig: { ...BASE_THEME, badgeStyle: "naam" },
        },
        holder: {
          languageCode: "hi-IN",
          fullNameEn: "Vicky Milankumar Patel",
          fullNameNative: "विकी मिलनकुमार पटेल",
          fields: { college: "Scaler School of Technology", role: "Mentor" },
        },
      })
    );
    expect(html).not.toContain("Mentor");
  });

  it.each(["naam", "stub", "editorial", "kaarigari", "roleblock", "generative", "terminal", "sticker", "diagonal", "pass"] as const)(
    "renders the %s signature badge with dual-script name, issuer, and QR footer",
    (badgeStyle) => {
      const html = renderToStaticMarkup(
        createElement(BadgePreview, {
          issuerName: "Sangam Club",
          event: {
            name: "Sangam Tech Fest",
            logoUrl: null,
            themeConfig: { ...BASE_THEME, badgeStyle },
          },
          holder: {
            languageCode: "hi-IN",
            fullNameEn: "Vicky Milankumar Patel",
            fullNameNative: "विकी मिलनकुमार पटेल",
            fields: { college: "Scaler School of Technology", role: "Participant" },
          },
          footer: createElement("div", { "data-qr": "ok" }, "Scan to check this card"),
        })
      );
      expect(html).toContain(`data-style="${badgeStyle}"`);
      expect(html).toContain("Vicky Milankumar Patel");
      expect(html).toContain("विकी मिलनकुमार पटेल");
      expect(html).toContain("Issued by Sangam Club");
      expect(html).toContain('data-qr="ok"');
    }
  );

  it("renders theme-matched inline SVG lanyard with primary and accent colors", () => {
    const html = renderToStaticMarkup(
      createElement(BadgeLanyard, {
        primaryColor: "#7A1C1C",
        accentColor: "#D9A404",
      })
    );
    expect(html).toContain("<svg");
    expect(html).toContain("#7A1C1C");
    expect(html).toContain("#D9A404");
  });
});

describe("LinkedIn share prefill URL (captions.ts)", () => {
  it("uses LinkedIn feed shareActive composer URL with encoded caption text", () => {
    const links = shareLinks("Excited to attend Anvil Hackathon!", "https://getpramaan.onrender.com/event/123");
    expect(links.linkedin).toContain("https://www.linkedin.com/feed/?shareActive=true&text=");
    expect(links.linkedin).toContain(encodeURIComponent("Excited to attend Anvil Hackathon!"));
  });
});
