import { describe, expect, it, vi } from "vitest";
import {
  ROSTER_STOP_WORDS,
  checkNameAgainstTranscript,
  checkRosterNames,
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
const RAW_LIST =
  "add four mentors: dnyaneshwar patil from coep, thenmozhi selvaraj, kshitij deshpande, and harpreet kaur ahluwalia";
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

  it("keeps mixed-case raw spelling when only the capitalisation was changed, and flags it", () => {
    const raw = "Add mentor Savio DeSouza and judge McKenzie D'Costa";
    const result = checkNameAgainstTranscript("Savio Desouza", raw, raw);
    expect(result.name).toBe("Savio DeSouza");
    expect(result.needsReview).toBe(true);
    expect(result.reasons[0]).toContain("capitalisation");
    expect(result.reasons[0]).toContain("Savio Desouza");

    expect(checkNameAgainstTranscript("Savio DeSouza", raw, raw).needsReview).toBe(false);
    expect(checkNameAgainstTranscript("Mckenzie D'costa", raw, raw)).toMatchObject({
      name: "McKenzie D'Costa",
      needsReview: true,
    });
  });

  it("accepts the model's capitalisation when the raw transcript is lower case", () => {
    const raw = "add mentor savio desouza";
    expect(checkNameAgainstTranscript("Savio DeSouza", raw, raw)).toEqual({
      name: "Savio DeSouza",
      needsReview: false,
      reasons: [],
    });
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

  it("keeps apostrophes and hyphens when it puts the raw spelling back", () => {
    const raw = "add mentor savio d'souza and judge anne-marie fernandes";
    expect(checkNameAgainstTranscript("Savio D'Sousa", raw, raw)).toMatchObject({
      name: "Savio D'Souza",
      needsReview: true,
    });
    expect(checkNameAgainstTranscript("Anne-Marie Fernandez", raw, raw).name).toBe("Anne-Marie Fernandes");
  });

  it("does not let a name run across punctuation in the transcript", () => {
    const raw = "add mentors harpreet kaur ahluwalia, anil rao";
    const merged = checkNameAgainstTranscript("Ahluwalia Anil Rao", raw, raw);
    expect(merged.name).toBe("Ahluwalia Anil Rao");
    expect(merged.needsReview).toBe(true);
    expect(merged.reasons[0]).toContain("not found in the raw transcript");
    expect(checkNameAgainstTranscript("Anil Rao", raw, raw).needsReview).toBe(false);
  });

  it("flags shortened, split and filler names when the rows are looked at together", () => {
    const raw = "add mentors harpreet kaur ahluwalia and anil rao";
    const check = (names: string[]) =>
      checkRosterNames(names, raw, raw, { claimedTexts: ["Mentor"], extraStopWords: [] });

    const [shortened] = check(["Harpreet Kaur", "Anil Rao"]);
    expect(shortened.needsReview).toBe(true);
    expect(shortened.reasons[0]).toBe(
      'The transcript has "ahluwalia" next to this name. Check the name is complete.'
    );

    const [first, second] = check(["Harpreet Kaur", "Ahluwalia", "Anil Rao"]);
    expect(first.needsReview).toBe(true);
    expect(first.reasons[0]).toContain('"ahluwalia"');
    expect(second.needsReview).toBe(true);
    expect(second.reasons[0]).toContain('"kaur"');

    for (const filler of ["Mentor", "Add", "Mentors and Judges"]) {
      const [result] = check([filler]);
      expect(result.needsReview).toBe(true);
      expect(result.reasons.join(" ")).toContain("not a name");
    }

    const intact = check(["Harpreet Kaur Ahluwalia", "Anil Rao"]);
    expect(intact.map((r) => r.needsReview)).toEqual([false, false]);
    expect(ROSTER_STOP_WORDS).toContain("mentors");
  });

  it("treats the event's field names and claimed field values as known words", () => {
    const raw = "add anil rao college coep and sunita sharma";
    const results = checkRosterNames(["Anil Rao", "Sunita Sharma"], raw, raw, {
      claimedTexts: ["COEP"],
      extraStopWords: ["College"],
    });
    expect(results.map((r) => r.needsReview)).toEqual([false, false]);
  });

  it("keeps both raw words when the model merged them, and never truncates", () => {
    const merged = checkNameAgainstTranscript("DeSouza", "add mentor savio de souza", "");
    expect(merged.name).toBe("De Souza");
    expect(merged.needsReview).toBe(true);
    expect(merged.reasons[0]).toContain('"de souza"');

    const joined = checkNameAgainstTranscript("Harpreetkaur", "add harpreet kaur", "");
    expect(joined.name).toBe("Harpreet Kaur");
    expect(joined.needsReview).toBe(true);

    const split = checkNameAgainstTranscript("Harpreet Kaur", "add harpreetkaur", "");
    expect(split.name).toBe("Harpreetkaur");
    expect(split.needsReview).toBe(true);
  });

  it("does not swap a short name for a different short word", () => {
    const result = checkNameAgainstTranscript("Rao", "add mentor ram and judge raj", "");
    expect(result.name).toBe("Rao");
    expect(result.needsReview).toBe(true);
    expect(result.reasons).toEqual(['"Rao" was not found in the raw transcript. Check it by hand.']);
    expect(checkNameAgainstTranscript("Anne-Mary Fernandes", "add anne-marie fernandes", "").name).toBe(
      "Anne-Mary Fernandes"
    );
  });

  it("caps a very long name before checking it and in the reason", () => {
    const result = checkNameAgainstTranscript("x".repeat(5000), "add mentor anil rao", "");
    expect(result.name).toHaveLength(200);
    expect(result.reasons[0].length).toBeLessThan(300);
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
    const { rows, dropped } = parseModelRoster('```json\n{"rows":[{"fullNameEn":"A B","role":"Mentor","fields":{}}]}\n```');
    expect(rows).toHaveLength(1);
    expect(dropped).toBe(0);
    expect(() => parseModelRoster("Sure, here is the roster")).toThrow(ModelOutputError);
    expect(() => parseModelRoster('{"rows": [}')).toThrow(ModelOutputError);
    expect(() => parseModelRoster('{"people": []}')).toThrow(ModelOutputError);
  });

  it("drops only the rows that have no usable name and counts them", () => {
    const { rows, dropped } = parseModelRoster(
      JSON.stringify({
        rows: [
          { fullNameEn: "Anil Rao", role: 7, fields: "none" },
          { fullNameEn: null, role: "Mentor" },
          { role: "Mentor" },
          "just a string",
          { fullNameEn: "   " },
          { fullNameEn: "Sunita Sharma", role: "Judge", fields: { college: "COEP" } },
        ],
      })
    );
    expect(dropped).toBe(4);
    expect(rows).toEqual([
      { fullNameEn: "Anil Rao", role: "", fields: {} },
      { fullNameEn: "Sunita Sharma", role: "Judge", fields: { college: "COEP" } },
    ]);
  });

  it("leaves the English name empty when the model romanised a native-script transcript", () => {
    const raw = "दो मेंटर जोड़ो: ज्ञानेश्वर पाटील, और तेनमोळी";
    const [row] = buildDraftRows([{ fullNameEn: "Dnyaneshwar Patil", role: "Mentor", fields: {} }], raw, raw, []);
    expect(row.fullNameEn).toBe("");
    expect(row.fullNameNative).toBeUndefined();
    expect(row.needsReview).toBe(true);
    expect(row.reviewReasons.join(" ")).toContain("English letters");
    expect(JSON.stringify(row)).not.toContain("Dnyaneshwar");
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
      raw,
      ["college", "year", "empty"]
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

  it("limits fields to the event's list, caps role and values, and caps the roster at 100 rows", () => {
    const raw = "add mentor kshitij deshpande";
    const [row] = buildDraftRows(
      [
        {
          fullNameEn: "Kshitij Deshpande",
          role: "R".repeat(300),
          fields: { COLLEGE: "x".repeat(300), "T-Shirt Size": "L", approved_by: "me", __proto__x: "1" },
        },
      ],
      raw,
      raw,
      ["College", "t-shirt size"]
    );
    expect(row.fields).toEqual({ College: "x".repeat(200), "t-shirt size": "L" });
    expect(row.role).toHaveLength(200);

    expect(buildDraftRows([{ fullNameEn: "Kshitij Deshpande", fields: { college: "A" } }], raw, raw, [])[0].fields).toEqual({});

    const many = Array.from({ length: 150 }, (_, i) => ({ fullNameEn: i < 30 ? " " : "Kshitij Deshpande" }));
    expect(buildDraftRows(many, raw, raw, [])).toHaveLength(100);
  });

  it("does not repeat the name or the role inside fields", () => {
    const raw = "add mentor kshitij deshpande from coep";
    const [row] = buildDraftRows(
      [
        {
          fullNameEn: "Kshitij Deshpande",
          role: "Mentor",
          fields: { name: "Kshitij Deshpande", Role: "Mentor", "Full Name": "Kshitij Deshpande", college: "COEP" },
        },
      ],
      raw,
      raw,
      ["name", "Full Name", "college", "role"]
    );
    expect(row.fields).toEqual({ college: "COEP" });
  });

  it("asks the model once more when the first reply is not usable JSON", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const replies = ["", JSON.stringify({ rows: [{ fullNameEn: "Thenmozhi Selvaraj", role: "Mentor", fields: {} }] })];
    let chats = 0;
    const deps = {
      dictate: async () => ({ transcript: RAW, text: CLEANED, languageCode: "en-IN", corrections: [], degraded: null }),
      chat: async () => replies[chats++] ?? "",
    };
    const draft = await buildRosterDraft({ audio: new Blob(["x"]), languageCode: "ta-IN" }, deps);
    expect(chats).toBe(2);
    expect(draft.rows).toHaveLength(1);
    expect(draft.droppedRows).toBe(0);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0].join(" ")).toContain("reply length 0");
    expect(warn.mock.calls[0].join(" ")).not.toContain("Thenmozhi");

    chats = 0;
    replies[1] = "still not json";
    await expect(
      buildRosterDraft({ audio: new Blob(["x"]), languageCode: "ta-IN" }, deps)
    ).rejects.toBeInstanceOf(ModelOutputError);
    expect(chats).toBe(2);
    warn.mockRestore();
  });

  it("runs dictate then the model on the cleaned text and applies the check", async () => {
    const calls: string[] = [];
    const draft = await buildRosterDraft(
      { audio: new Blob(["x"]), languageCode: "mr-IN", eventFields: ["college"] },
      {
        dictate: async (params) => {
          calls.push(`dictate:${params.languageCode}`);
          return { transcript: RAW_LIST, text: CLEANED, languageCode: "en-IN", corrections: [], degraded: null };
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
    expect(draft.transcript).toBe(RAW_LIST);
    expect(draft.cleanedText).toBe(CLEANED);
    expect(draft.rows.map((row) => [row.fullNameEn, row.needsReview])).toEqual([
      ["Dnyaneshwar Patil", true],
      ["Thenmozhi Selvaraj", false],
    ]);
  });
});
