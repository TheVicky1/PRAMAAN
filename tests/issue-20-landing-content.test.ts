import { describe, expect, it } from "vitest";
import { HOLDERS, PRODUCTS, ROUTES, STEPS } from "@/components/marketing/content";
import { SUPPORTED_LANGUAGES } from "@/types/pramaan";

describe("landing page content", () => {
  it("lists all 11 Sarvam products as 6 core and 5 add-on", () => {
    expect(PRODUCTS).toHaveLength(11);
    expect(PRODUCTS.filter((p) => p.group === "core")).toHaveLength(6);
    expect(PRODUCTS.filter((p) => p.group === "addon")).toHaveLength(5);
    expect(new Set(PRODUCTS.map((p) => p.id)).size).toBe(11);
  });

  it("has a removal-test line for every product", () => {
    for (const product of PRODUCTS) {
      expect(product.does.length).toBeGreaterThan(0);
      expect(product.without.length).toBeGreaterThan(0);
    }
  });

  it("has one sample holder for each supported language", () => {
    const scripts = HOLDERS.map((h) => `${h.script}-IN`).sort();
    const supported = SUPPORTED_LANGUAGES.map((l) => l.code).sort();
    expect(scripts).toEqual(supported);
  });

  it("writes every sample native name outside the Latin script", () => {
    for (const holder of HOLDERS) {
      expect(holder.nameNative).not.toMatch(/[A-Za-z]/);
      expect(holder.nameEn).toMatch(/^[A-Za-z ]+$/);
    }
  });

  it("walks through six steps", () => {
    expect(STEPS).toHaveLength(6);
  });

  it("points the calls to action at the platform routes", () => {
    expect(ROUTES.organiser).toBe("/app/organiser");
    expect(ROUTES.demo).toBe("/participate/demo");
    expect(ROUTES.scoreboard).toBe("/agnipariksha");
  });
});
