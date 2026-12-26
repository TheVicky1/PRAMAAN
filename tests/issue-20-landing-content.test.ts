import { describe, expect, it } from "vitest";
import {
  badgeLabel,
  HOLDER_ROTATION_CYCLES,
  HOLDER_ROTATION_MS,
  HOLDERS,
  PRODUCTS,
  RAW_LETTER,
  RAW_SPOKEN,
  rawCapture,
  ROUTES,
  STEPS,
} from "@/components/marketing/content";
import SceneBoundary from "@/components/marketing/SceneBoundary";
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

  it("shows a spoken transcript only when Saaras is on", () => {
    expect(rawCapture(true, true)).toBe(RAW_SPOKEN);
    expect(rawCapture(true, false)).toBe(RAW_SPOKEN);
    expect(rawCapture(false, true)).toBe(RAW_LETTER);
    expect(rawCapture(false, false)).toBeNull();
    expect(RAW_SPOKEN).toMatch(/my name is/);
    expect(RAW_LETTER).not.toMatch(/my name is|speaking/i);
    expect(RAW_LETTER).toMatch(/letter/i);
  });

  it("describes the badge differently at each step", () => {
    const holder = HOLDERS[0];
    const labels = [-1, 0, 1, 2, 3, 4, 5].map((phase) => badgeLabel(phase, holder));
    expect(new Set(labels).size).toBe(labels.length);
    // No name is on the badge in the first two steps, so none is announced.
    expect(badgeLabel(0, holder)).not.toContain(holder.nameEn);
    expect(badgeLabel(1, holder)).not.toContain(holder.nameEn);
    expect(badgeLabel(0, holder)).toMatch(/empty/i);
    expect(badgeLabel(1, holder)).toMatch(/listening/i);
    for (const phase of [-1, 2, 3, 4, 5]) {
      expect(badgeLabel(phase, holder)).toContain(holder.nameEn);
      expect(badgeLabel(phase, holder)).toContain(holder.language);
    }
    expect(badgeLabel(2, holder)).not.toMatch(/approved|QR/);
    expect(badgeLabel(3, holder)).toMatch(/approved/);
    expect(badgeLabel(3, holder)).not.toMatch(/QR/);
    expect(badgeLabel(4, holder)).toMatch(/QR code added/);
    expect(badgeLabel(5, holder)).toMatch(/^Share image/);
  });

  it("stops the hero rotation after two passes", () => {
    expect(HOLDER_ROTATION_CYCLES).toBe(2);
    expect(HOLDER_ROTATION_MS).toBeGreaterThanOrEqual(2000);
  });
});

describe("3D scene error boundary", () => {
  it("renders its children until something throws, then nothing", () => {
    const boundary = new SceneBoundary({ children: "scene" });
    expect(boundary.render()).toBe("scene");
    boundary.state = SceneBoundary.getDerivedStateFromError();
    expect(boundary.render()).toBeNull();
  });

  it("tells the stage when the scene has failed", () => {
    let calls = 0;
    const boundary = new SceneBoundary({ children: null, onError: () => { calls += 1; } });
    boundary.componentDidCatch();
    expect(calls).toBe(1);
  });

  it("teaser wording never prints null, NaN or a made-up zero", async () => {
    const { gapNumberLine, stepScoreLine, NO_DATA_YET } = await import(
      "@/components/marketing/content"
    );
    expect(gapNumberLine(42)).toBe(
      "Gap number: 42% of the pronunciations the owner rejected had passed the automatic check."
    );
    expect(gapNumberLine(0)).toContain("0%");
    expect(gapNumberLine(33.333)).toContain("33.3%");
    for (const bad of [null, undefined, NaN, "12", -1]) {
      expect(gapNumberLine(bad)).toBe("Gap number: not enough data yet.");
    }
    expect(stepScoreLine({ total: 10, ownerPassed: 7 })).toBe("7 of 10 accepted by the owner");
    // Names nobody has judged yet do not count against the model.
    expect(stepScoreLine({ total: 10, ownerPassed: 3, ownerJudged: 4 })).toBe(
      "3 of 4 accepted by the owner"
    );
    for (const row of [
      undefined,
      null,
      {},
      { total: 0, ownerPassed: 0 },
      { total: 10, ownerPassed: 0, ownerJudged: 0 },
      { total: 5, ownerPassed: null },
      { total: null, ownerPassed: 2 },
    ]) {
      expect(stepScoreLine(row)).toBe(NO_DATA_YET);
    }
  });
});
