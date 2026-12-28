import { describe, expect, it } from "vitest";
import { easeCapitals, readBackTemplateEn, spokenName, writeOutBloodGroup, writeOutRelations } from "@/lib/intake/voice-pipeline";

describe("short forms on ID cards", () => {
  it.each([
    ["guardian: D/o Ramesh Yadav.", "guardian: daughter of Ramesh Yadav."],
    ["S/O: Mohan Yadav", "son of Mohan Yadav"],
    ["W/o. Dheeraj Yadav", "wife of Dheeraj Yadav"],
    ["d/o ramesh", "daughter of ramesh"],
    ["W/o धीरज", "wife of धीरज"],
    ["D / o Ramesh, S/o Mohan", "daughter of Ramesh, son of Mohan"],
  ])("%s", (text, expected) => expect(writeOutRelations(text)).toBe(expected));

  it.each(["food: w/o onion", "W/o onion", "Room D/12", "CSE/ODD", "AND/OR", "college: IIT Delhi"])("leaves %s alone", (text) =>
    expect(writeOutRelations(text)).toBe(text)
  );

  it("writes them out before the read-back is translated", () => {
    expect(readBackTemplateEn({ guardian: "W/o Dheeraj Yadav" }).tail[0]).toBe("guardian: wife of Dheeraj Yadav.");
  });
});

describe("blood groups with a minus", () => {
  it.each([["O-", "O negative"], ["ab -", "AB negative"], ["A1B-ve", "A1B negative"], ["B −", "B negative"], ["O -ve.", "O negative"], ["O Rh-", "O negative"], ["AB (-)", "AB negative"], ["O Rh (-ve)", "O negative"]])(
    "%s",
    (value, expected) => expect(writeOutBloodGroup("Blood Group", value)).toBe(expected)
  );

  it.each([["blood group", "O+"], ["blood group", "O negative"], ["blood group", "-"], ["grade", "B-"], ["section", "A-"]])(
    "leaves %s %s alone",
    (key, value) => expect(writeOutBloodGroup(key, value)).toBe(value)
  );

  it("writes it out before the read-back is translated", () => {
    expect(readBackTemplateEn({ blood_group: "O-" }).tail[0]).toBe("blood_group: O negative.");
  });
});

describe("names in capitals", () => {
  it.each([["ASHA RANI", "Asha Rani"], ["Asha RANI", "Asha Rani"], ["R.K. NAIR", "R.K. Nair"], ["MD ZUBAIR ALAM", "MD Zubair Alam"], ["D'SOUZA", "D'Souza"], ["ILA RAI", "Ila Rai"], ["SRI JHA", "Sri Jha"]])(
    "%s",
    (name, expected) => expect(easeCapitals(name)).toBe(expected)
  );

  it.each(["Asha Rani", "KRR Nair", "AKS Nair", "AVS Rao", "McDonald", "आशा रानी"])("leaves %s alone", (name) => expect(easeCapitals(name)).toBe(name));

  it("keeps an accepted respelling as it is", () => {
    expect(spokenName("ASHA RANI", "", [{ original_name: "asha", accepted_respelling: "AA-SHA" }])).toBe("AA-SHA Rani");
  });
});
