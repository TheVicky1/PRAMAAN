import { describe, expect, it } from "vitest";
import { containsName, sameName } from "@/lib/agnipariksha/match";

describe("name matching", () => {
  it("ignores case, punctuation, spacing and joiners but not spelling", () => {
    expect(sameName("Karthik  Rao.", "karthik rao")).toBe(true);
    expect(sameName("Ram Kumar", "Ramkumar")).toBe(true);
    expect(sameName("क्\u200dष", "क्ष")).toBe(true);
    expect(sameName("Kartik Rao", "Karthik Rao")).toBe(false);
    expect(sameName("", "")).toBe(false);
  });

  it("finds a name only as whole words", () => {
    expect(containsName("मेरा नाम कार्तिक राव है।", "कार्तिक राव")).toBe(true);
    expect(containsName("My name is Ramkumar.", "Ram Kumar")).toBe(true);
    expect(containsName("My name is Ramesh", "Ram")).toBe(false);
    expect(containsName("कार्तिका", "कार्तिक")).toBe(false);
    expect(containsName("anything", "")).toBe(false);
  });

  it("treats composed and decomposed letters as the same", () => {
    expect(sameName("\u095c", "\u0921\u093c")).toBe(true);
  });
});

describe("Malayalam final letters", () => {
  it("counts both ways of storing them as the same name", () => {
    expect(sameName("മേനോന\u0d4d\u200d", "മേനോൻ")).toBe(true);
    expect(sameName("നായര\u0d4d\u200d", "നായർ")).toBe(true);
    expect(sameName("നായൻ", "നായർ")).toBe(false);
  });
});
