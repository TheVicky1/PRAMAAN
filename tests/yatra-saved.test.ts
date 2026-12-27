import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { cleanName } from "@/lib/yatra/names";
import { SAVED_NAMES, clipUrl, savedPath, type SavedJourney } from "@/lib/yatra/saved";
import { STOPS } from "@/lib/yatra/stops";

const read = (name: string) => readFileSync(`public${savedPath(name)}`, "utf8");

describe("saved journeys", () => {
  it.each([...SAVED_NAMES])("%s is complete, with sound at every stop", (name) => {
    const journey = JSON.parse(read(name)) as SavedJourney;
    expect(journey.name).toBe(name);
    expect(journey.recordedOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(journey.stops).toHaveLength(STOPS.length);
    for (const stop of journey.stops) {
      expect(stop.native).not.toBe("");
      expect(cleanName(stop.english)).toBe(stop.english);
      expect(clipUrl(stop.audioBase64!)).toMatch(/^data:audio\/mpeg/);
    }
  });

  it("stay small and never name a voice model", () => {
    for (const name of SAVED_NAMES) {
      const file = read(name);
      expect(file.length).toBeLessThan(400_000);
      const sound = (JSON.parse(file) as SavedJourney).stops
        .map((stop) => Buffer.from(stop.audioBase64!, "base64").toString("latin1"))
        .join("");
      expect(file.replace(/"audioBase64":"[^"]*"/g, "") + sound).not.toMatch(/bulbul|model/i);
    }
  });

  it("has no forgotten recording", () => {
    expect(readdirSync("public/yatra").map((file) => `/yatra/${file}`).sort()).toEqual(
      SAVED_NAMES.map((name) => savedPath(name)).sort()
    );
  });

  it("only answers for the made-up names", () => {
    expect(savedPath("jyotsna deshmukh")).toBe("/yatra/jyotsna-deshmukh.json");
    expect(savedPath("Jyotsna Kulkarni")).toBeNull();
  });

  it("is recorded in the order of the route", () => {
    const script = readFileSync("scripts/yatra-record.ts", "utf8");
    expect(script).toContain(`const STOP_IDS = [${STOPS.map((stop) => `"${stop.id}"`).join(", ")}]`);
  });
});

it("plays live clips as WAV", () => {
  expect(clipUrl("UklGRg==")).toBe("data:audio/wav;base64,UklGRg==");
});
