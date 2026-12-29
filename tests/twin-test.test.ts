import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { blame, goodLanguages, guessChance, lostName, tally, writePage, writeReport, type Pair, type Result, type Try } from "../scripts/twin-test";
import { isEntirelyInScript } from "@/lib/intake/doc-fields";
import type { LanguageCode } from "@/types/pramaan";

const cases = JSON.parse(readFileSync("scripts/twin-pairs.json", "utf8"));
const tries = (swapped: number, total = 5, prefix = ""): Try[] =>
  Array.from({ length: total }, (_, i) => ({
    heard: "x", own: i >= swapped, twin: i < swapped, passesAsTwin: i < swapped,
    ...(prefix && i < 2 && { clip: `clips/${prefix}${i}.mp3` }),
  }));
const pair = (kind: Pair["kind"], a: Try[], b: Try[]): Result => ({
  language: "hi-IN", kind, names: [{ native: "मीणा", en: "Meena" }, { native: "मीना", en: "Meena" }], tries: [a, b],
});

describe("twin test", () => {
  it("calls a name lost only at 80% swaps over at least one full run", () => {
    expect(lostName(pair("sound", tries(4), tries(0)))).toBe(0);
    expect(lostName(pair("sound", tries(0), tries(5)))).toBe(1);
    expect(lostName(pair("sound", tries(3), tries(0)))).toBeNull();
    expect(lostName(pair("sound", tries(4, 4), tries(0)))).toBeNull();
    expect(lostName(pair("sound", tries(12, 15), tries(0, 15)))).toBe(0);
    expect(lostName(pair("sound", tries(11, 15), tries(0, 15)))).toBeNull();
  });

  it("works out the chance of guessing", () => {
    expect(guessChance(0, 6)).toBe(1);
    expect(guessChance(6, 6)).toBeCloseTo(1 / 64);
    expect(guessChance(5, 6)).toBeCloseTo(7 / 64);
  });

  it("blames a model only with enough answers", () => {
    expect(blame(5, 5)).toBe("not enough answers yet");
    expect(blame(6, 6)).toContain("the ear");
    expect(blame(5, 6)).toBe("unclear");
    expect(blame(6, 12)).toContain("the voice");
    expect(blame(3, 6)).toBe("unclear");
  });

  it("counts can't tell as not right, and drops a listener who misses the easy clips", () => {
    const lost = pair("sound", tries(5, 5, "a"), tries(0, 5, "b"));
    const control = pair("control", tries(0, 5, "c"), tries(0, 5, "d"));
    const good = {
      listener: "a",
      answers: {
        "clips/a0.mp3": "मीणा", "clips/a1.mp3": "can't tell", "clips/b0.mp3": "मीना", "clips/b1.mp3": "मीणा",
        "clips/c0.mp3": "मीणा", "clips/c1.mp3": "मीणा", "clips/d0.mp3": "मीना", "clips/d1.mp3": "मीना",
      },
    };
    expect(tally([good], [lost])).toEqual({ right: 2, total: 4 });
    expect([...goodLanguages(good, [lost, control])]).toEqual(["hi-IN"]);
    const guesser = { listener: "b", answers: { ...good.answers, "clips/c0.mp3": "मीना", "clips/d0.mp3": "मीणा" } };
    expect(goodLanguages(guesser, [lost, control]).size).toBe(0);
    const report = writeReport([lost, control], [good, guesser], cases.languages, "1 January 2027");
    expect(report).toContain("2 answer sheets, 1 used");
    expect(report).toContain("| 2 of 4 | not enough answers yet |");
    expect(report).toContain("**1 of 1 pairs lost a name.**");
  });

  it("keeps the answers out of the listening page", () => {
    const page = writePage([pair("sound", tries(5, 5, "a"), tries(0, 5, "b"))], cases.languages);
    const data = JSON.parse(page.match(/const DATA = (.*);/)![1]);
    expect(data.clips).toHaveLength(4);
    for (const clip of data.clips) expect(Object.keys(clip).sort()).toEqual(["clip", "language", "names"]);
  });

  it("writes every name in its own script and compares two different names", () => {
    for (const { language, names } of cases.pairs as Pair[]) {
      expect(names[0].native).not.toBe(names[1].native);
      for (const { native } of names) expect(isEntirelyInScript(native, language as LanguageCode), native).toBe(true);
    }
  });
});
