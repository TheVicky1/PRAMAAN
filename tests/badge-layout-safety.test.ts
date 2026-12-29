import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { BadgePreview, type BadgeHolder } from "@/components/organiser/BadgePreview";
import type { BadgeEditorActions } from "@/components/organiser/EditableSlot";
import { layoutTexts, safeLayout } from "@/lib/events/layout-safety";
import { ThemeSchema } from "@/lib/events/theme";
import { assertNotGovIdLookalike, GovIdBlockedError } from "@/lib/safety/gov-id-guard";
import type { BadgeLayout, EventThemeConfig } from "@/types/pramaan";

const THEME: EventThemeConfig = {
  primaryColor: "#7a1c1c",
  accentColor: "#d9a404",
  badgeStyle: "modern",
  fields: ["college"],
  language: "hi-IN",
};

const HOLDER: BadgeHolder = {
  languageCode: "hi-IN",
  fullNameEn: "Kavita Yadav",
  fullNameNative: "कविता यादव",
  fields: { college: "Govt. Arts College" },
};

const EDITOR: BadgeEditorActions = { selectedId: null, onSelect() {}, onMove() {}, onEditText() {}, onDelete() {} };

const badge = (layout: BadgeLayout, holder?: BadgeHolder, editable?: BadgeEditorActions) =>
  renderToStaticMarkup(
    createElement(BadgePreview, {
      issuerName: "Sangam Club",
      event: { name: "Sangam Tech Fest", logoUrl: null, themeConfig: { ...THEME, layout } },
      holder,
      editable,
    })
  );

describe("safeLayout", () => {
  it("never hides the name or the issuer", () => {
    const safe = safeLayout({ name: { hidden: true, x: 4 }, issuer: { hidden: true }, logo: { hidden: true } });
    expect(safe.name.hidden).toBeUndefined();
    expect(safe.issuer.hidden).toBeUndefined();
    expect(safe.logo.hidden).toBe(true);
  });

  it("drops any words put in place of the issuer line", () => {
    expect(safeLayout({ issuer: { text: "Government of India", y: 3 } }).issuer).toEqual({ y: 3 });
  });

  it("leaves other parts alone", () => {
    const layout = { title: { x: 5, text: "Fest" }, "custom:1": { text: "Welcome" } };
    expect(safeLayout(layout)).toEqual(layout);
  });
});

describe("the saved theme", () => {
  it("is cleaned when it is read, so the server never stores a hidden issuer", () => {
    const parsed = ThemeSchema.parse({ ...THEME, layout: { issuer: { hidden: true, text: "Certified by nobody" }, name: { hidden: true } } });
    expect(parsed.layout?.issuer).toEqual({});
    expect(parsed.layout?.name).toEqual({});
  });

  it("gives every word an organiser typed onto the badge to the government ID check", () => {
    const words = layoutTexts({ title: { text: "Aadhaar Card" }, "custom:1": { text: "Welcome" }, logo: { x: 3 } });
    expect(words).toEqual(["Aadhaar Card", "Welcome"]);
    expect(() => assertNotGovIdLookalike(...words)).toThrow(GovIdBlockedError);
    expect(layoutTexts(undefined)).toEqual([]);
  });
});

describe("a badge drawn from an old or hand-made theme", () => {
  it("always says who issued it", () => {
    expect(badge({ issuer: { hidden: true } }, HOLDER)).toContain("Issued by Sangam Club");
    const html = badge({ issuer: { text: "Certified by Ministry of Everything" } }, HOLDER);
    expect(html).toContain("Issued by Sangam Club");
    expect(html).not.toContain("Ministry");
  });

  it("always shows the holder's name", () => {
    expect(badge({ name: { hidden: true } }, HOLDER)).toContain("कविता यादव");
  });

  it("keeps the name and the issuer in place on an issued badge", () => {
    const html = badge({ name: { x: 180, y: 240 }, issuer: { x: -180, y: -240 }, title: { x: 12, y: 0 } }, HOLDER);
    expect(html).not.toContain("translate(180px, 240px)");
    expect(html).not.toContain("translate(-180px, -240px)");
    expect(html).toContain("translate(12px, 0px)");
  });

  it("keeps them in place on the sample shown on the public event page too", () => {
    const html = badge({ name: { x: 180, y: 240 }, issuer: { x: -150, y: -200 } });
    expect(html).not.toContain("translate(180px, 240px)");
    expect(html).not.toContain("translate(-150px, -200px)");
    expect(html).toContain("Issued by Sangam Club");
  });

  it("still lets the organiser drag them inside the editor", () => {
    expect(badge({ name: { x: 20, y: 10 } }, undefined, EDITOR)).toContain("translate(20px, 10px)");
  });

  it("gives the name and the issuer no delete button in the editor", () => {
    const html = badge({}, undefined, EDITOR);
    expect(html).toContain('aria-label="Delete Event title"');
    expect(html).not.toContain('aria-label="Delete Holder name"');
    expect(html).not.toContain('aria-label="Delete Issuer"');
    expect(html).not.toContain('aria-label="Edit Issuer"');
  });
});
