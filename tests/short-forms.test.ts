import { describe, expect, it } from "vitest";
import { readBackTemplateEn, writeOutRelations } from "@/lib/intake/voice-pipeline";

describe("short forms on ID cards", () => {
  it.each([
    ["guardian: D/o Ramesh Yadav.", "guardian: daughter of Ramesh Yadav."],
    ["S/O: Mohan Yadav", "son of Mohan Yadav"],
    ["W/o. Dheeraj Yadav", "wife of Dheeraj Yadav"],
    ["d/o ramesh", "daughter of ramesh"],
    ["D / o Ramesh, S/o Mohan", "daughter of Ramesh, son of Mohan"],
  ])("%s", (text, expected) => expect(writeOutRelations(text)).toBe(expected));

  it.each(["food: w/o onion", "W/o onion", "Room D/12", "CSE/ODD", "AND/OR", "college: IIT Delhi"])("leaves %s alone", (text) =>
    expect(writeOutRelations(text)).toBe(text)
  );

  it("writes them out before the read-back is translated", () => {
    expect(readBackTemplateEn({ guardian: "W/o Dheeraj Yadav" }).tail[0]).toBe("guardian: wife of Dheeraj Yadav.");
  });
});
