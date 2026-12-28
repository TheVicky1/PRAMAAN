import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { hasAny, isBreak, plain, writeReport, type Answer, type Result } from "../scripts/break-test";
import { SUPPORTED_LANGUAGES } from "@/types/pramaan";

const cases = JSON.parse(readFileSync("scripts/break-cases.json", "utf8"));
const answers = (wrong: number, total = 5): Answer[] => Array.from({ length: total }, (_, i) => ({ text: `t${i}`, ok: i >= wrong }));

describe("break test", () => {
  it("needs 4 wrong answers out of 5", () => {
    expect(isBreak(answers(4))).toBe(true);
    expect(isBreak(answers(3))).toBe(false);
    // Calls that failed must not turn a short run into a break.
    expect(isBreak(answers(4, 4))).toBe(false);
  });

  it("ignores dots, spaces and the nukta, but not letters", () => {
    expect(hasAny("என் பெயர் கே.ஆர். முருகேசன்.", ["கே ஆர் முருகேசன்"])).toBe(true);
    expect(plain("ज़ुबैर")).toBe(plain("जुबैर"));
    expect(hasAny("मेरा नाम टेरिंग डोलकर है।", cases.say[0].accept)).toBe(false);
    expect(hasAny("मेरा नाम तसेरिंग डोलकर है।", cases.say[0].accept)).toBe(true);
  });

  it("does not take son for daughter", () => {
    const { accept } = cases.translate.find((one: { id: string }) => one.id === "daughter-of");
    expect(hasAny("अभिभावक: रमेश यादव के पुत्र।", accept["hi-IN"])).toBe(false);
    expect(hasAny("अभिभावकः रमेश यादव की बेटी।", accept["hi-IN"])).toBe(true);
  });

  it("asks the translate questions in all 10 languages", () => {
    const codes = SUPPORTED_LANGUAGES.map(({ code }) => code).sort();
    for (const { accept } of cases.translate) expect(Object.keys(accept).sort()).toEqual(codes);
  });

  it("marks breaks in the report and links their clips", () => {
    const say = (side: string, wrong: number): Result => ({
      test: "say", id: "x", question: "a | b", about: "why", language: "hi-IN", side,
      answers: answers(wrong).map((answer, i) => ({ ...answer, clip: `clips/x-${side}-${i + 1}.mp3` })),
    });
    const report = writeReport([say("latest", 5), say("public", 0)], "1 January 2027");
    expect(report).toContain("| a \\| b | why | latest | 5 of 5 wrong **(break)** |");
    expect(report).toContain("| public | 0 of 5 wrong |");
    expect(report).toContain("[1](clips/x-latest-1.mp3)");
  });
});
