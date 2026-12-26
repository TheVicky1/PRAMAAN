import { describe, expect, it } from "vitest";
import { gapNumberPercent } from "@/lib/agnipariksha/gap";

describe("Gap Number", () => {
  it("is the share of rejected clips that the automatic check had passed", () => {
    expect(gapNumberPercent(8, 6)).toBe(75);
    expect(gapNumberPercent(3, 1)).toBe(33.3);
    expect(gapNumberPercent(4, 0)).toBe(0);
  });

  it("is null, not 0, while nobody has rejected a clip", () => {
    expect(gapNumberPercent(0, 0)).toBeNull();
  });
});
