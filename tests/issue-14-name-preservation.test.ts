import { describe, expect, it } from "vitest";
import {
  checkNameAgainstTranscript,
  isLatinScript,
  normaliseForCompare,
  similarity,
} from "@/lib/roster/name-preservation";
import {
  ModelOutputError,
  buildDraftRows,
  buildRosterDraft,
  parseModelRoster,
} from "@/lib/roster/dictate-roster";

const RAW =
  "add four mentors dnyaneshwar patil from coep thenmozhi  selvaraj kshitij deshpande and harpreet kaur ahluwalia";
const CLEANED =
  "Add four mentors: Gyaneshwar Patil from COEP, Thenmozhi Selvaraj, Kshitij Deshpande and Harpreet Kaur Ahluwalia.";

describe("name-preservation check", () => {
  it("ignores case and whitespace when comparing", () => {
    expect(normaliseForCompare("  Thenmozhi   SELVARAJ ")).toBe("thenmozhi selvaraj");
    expect(similarity("Kshitij", "kshitij")).toBe(1);
  });

  it("accepts a name that is in the raw transcript, whatever its casing or spacing", () => {
    const result = checkNameAgainstTranscript("Thenmozhi Selvaraj", RAW, CLEANED);
    expect(result).toEqual({ name: "Thenmozhi Selvaraj", needsReview: false, reasons: [] });
    expect(checkNameAgainstTranscript("Harpreet Kaur Ahluwalia", RAW, CLEANED).needsReview).toBe(false);
  });

  it("keeps raw Dnyaneshwar when the cleaned text wrote Gyaneshwar, and flags it", () => {
    const result = checkNameAgainstTranscript("Gyaneshwar Patil", RAW, CLEANED);
    expect(result.name).toBe("Dnyaneshwar Patil");
    expect(result.needsReview).toBe(true);
    expect(result.reasons[0]).toContain("The cleaned text changed");
    expect(result.reasons[0]).toContain("Gyaneshwar Patil");
  });

  it("keeps the raw spelling when the model itself changed a name", () => {
    const result = checkNameAgainstTranscript("Kshitiz Deshpande", RAW, CLEANED);
    expect(result.name).toBe("Kshitij Deshpande");
    expect(result.needsReview).toBe(true);
    expect(result.reasons[0]).toContain("The model changed");

    const tamil = checkNameAgainstTranscript("Tenmoli Selvaraj", RAW, CLEANED);
    expect(tamil.name).toBe("Thenmozhi Selvaraj");
    expect(tamil.needsReview).toBe(true);
  });

  it("flags a name that cannot be traced to the transcript at all", () => {
    const result = checkNameAgainstTranscript("Rohan Mehta", RAW, CLEANED);
    expect(result.name).toBe("Rohan Mehta");
    expect(result.needsReview).toBe(true);
    expect(result.reasons[0]).toContain("not found in the raw transcript");
  });

  it("does not swap one real name for a different similar one that was also said", () => {
    const raw = "mentors are kiran rao and karan rao";
    expect(checkNameAgainstTranscript("Karan Rao", raw, raw)).toMatchObject({
      name: "Karan Rao",
      needsReview: false,
    });
  });

  it("works on native script names and keeps the raw form", () => {
    const raw = "दो मेंटर जोड़ो ज्ञानेश्वर पाटील और तेनमोळी";
    expect(checkNameAgainstTranscript("ज्ञानेश्वर पाटील", raw, raw).needsReview).toBe(false);
    const changed = checkNameAgainstTranscript("ज्ञानेश्वर पाटिल", raw, raw);
    expect(changed.name).toBe("ज्ञानेश्वर पाटील");
    expect(changed.needsReview).toBe(true);
    expect(isLatinScript("ज्ञानेश्वर")).toBe(false);
    expect(isLatinScript("D'Souza-Iyer")).toBe(true);
  });
});

describe("roster draft building", () => {
  it("parses model JSON, including a fenced reply, and rejects malformed output", () => {
    const rows = parseModelRoster('```json\n{"rows":[{"fullNameEn":"A B","role":"Mentor","fields":{}}]}\n```');
    expect(rows).toHaveLength(1);
    expect(() => parseModelRoster("Sure, here is the roster")).toThrow(ModelOutputError);
    expect(() => parseModelRoster('{"rows": [}')).toThrow(ModelOutputError);
    expect(() => parseModelRoster('{"people": []}')).toThrow(ModelOutputError);
  });

  it("builds rows, drops empty names and sends native-script names for review", () => {
    const raw = "add mentor ज्ञानेश्वर पाटील and judge kshitij deshpande";
    const rows = buildDraftRows(
      [
        { fullNameEn: "ज्ञानेश्वर पाटील", role: "Mentor", fields: { college: " COEP ", year: 3, empty: null } },
        { fullNameEn: "Kshitij Deshpande", role: null, fields: null },
        { fullNameEn: "   ", role: "Mentor", fields: {} },
      ],
      raw,
      raw
    );
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({
      fullNameEn: "",
      fullNameNative: "ज्ञानेश्वर पाटील",
      role: "Mentor",
      fields: { college: "COEP", year: "3" },
      needsReview: true,
    });
    expect(rows[1]).toEqual({
      fullNameEn: "Kshitij Deshpande",
      role: "",
      fields: {},
      needsReview: false,
      reviewReasons: [],
    });
  });

  it("runs dictate then the model on the cleaned text and applies the check", async () => {
    const calls: string[] = [];
    const draft = await buildRosterDraft(
      { audio: new Blob(["x"]), languageCode: "mr-IN", fieldHints: ["college"] },
      {
        dictate: async (params) => {
          calls.push(`dictate:${params.languageCode}`);
          return { transcript: RAW, text: CLEANED, languageCode: "en-IN", corrections: [], degraded: null };
        },
        chat: async (params) => {
          calls.push(`chat:${params.messages[1].content}`);
          return JSON.stringify({
            rows: [
              { fullNameEn: "Gyaneshwar Patil", role: "Mentor", fields: { college: "COEP" } },
              { fullNameEn: "Thenmozhi Selvaraj", role: "Mentor", fields: {} },
            ],
          });
        },
      }
    );
    expect(calls).toEqual(["dictate:mr-IN", `chat:${CLEANED}`]);
    expect(draft.transcript).toBe(RAW);
    expect(draft.cleanedText).toBe(CLEANED);
    expect(draft.rows.map((row) => [row.fullNameEn, row.needsReview])).toEqual([
      ["Dnyaneshwar Patil", true],
      ["Thenmozhi Selvaraj", false],
    ]);
  });
});
