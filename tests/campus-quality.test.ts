import { describe, expect, it } from "vitest";
import { nextQuality } from "@/components/marketing/campus/quality";

const settle = (costAtFull: number) => {
  let quality: number | null = 1;
  let steps = 0;
  // The time a frame takes follows the number of pixels.
  for (; steps < 10 && quality !== null; steps++) {
    const next = nextQuality(quality, Math.max(1 / 60, costAtFull * quality * quality));
    if (next === quality) break;
    quality = next;
  }
  return { quality, steps };
};

describe("how sharp the campus is drawn", () => {
  it("stays at full on a device that keeps up", () => expect(settle(1 / 60)).toEqual({ quality: 1, steps: 0 }));

  it("settles within two steps on a device that is a bit slow", () => {
    const { quality, steps } = settle(1 / 25);
    expect(steps).toBeLessThanOrEqual(2);
    expect(quality).toBeLessThan(0.9);
    expect(quality).toBeGreaterThanOrEqual(0.5);
  });

  it("gives up at once on a device that draws 3 frames a second", () => {
    const { quality, steps } = settle(1 / 3);
    expect(quality).toBeNull();
    expect(steps).toBe(1);
  });

  it("gives up on one that stays slow at the lowest setting", () => expect(nextQuality(0.5, 1 / 15)).toBeNull());

  it("keeps the lowest setting while it is still watchable", () => expect(nextQuality(0.5, 1 / 25)).toBe(0.5));
});
