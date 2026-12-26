import { describe, expect, it } from "vitest";
import {
  MAX_FIELD_CHARS,
  buildExtractionMessages,
  cardFieldNames,
  compareReadings,
  decideStatus,
  mergeFields,
  normaliseForCompare,
  parseDocReading,
  prismFlagReason,
  sameValue,
} from "@/lib/intake/doc-fields";

const FIELDS = ["college", "role"];

describe("doc intake field normalisation", () => {
  it("ignores case, whitespace and punctuation when comparing", () => {
    expect(normaliseForCompare("  St. Xavier's  College ")).toBe("stxavierscollege");
    expect(sameValue("IIT-Madras", "iit madras")).toBe(true);
    expect(sameValue("Karthik", "Kartik")).toBe(false);
    expect(sameValue("கார்த்திக்", "கார்த்திக் ")).toBe(true);
  });

  it("drops the name and duplicates from the event field list", () => {
    expect(cardFieldNames(["Name", "college", "College", " role ", "full name", ""])).toEqual([
      "college",
      "role",
    ]);
  });

  it("puts the wanted fields in the prompt and caps the document text", () => {
    const messages = buildExtractionMessages("x".repeat(10_000), FIELDS);
    expect(messages[0].content).toContain('"college": string');
    expect(messages[1].content.length).toBe(6000);
  });
});

describe("parseDocReading", () => {
  it("reads JSON wrapped in a code fence and prose", () => {
    const raw = 'Here it is:\n```json\n{"fullNameEn": " Kartik  Rao ", "fields": {"College": "IIT Madras", "role": ""}}\n```';
    expect(parseDocReading(raw, FIELDS)).toEqual({
      fullNameEn: "Kartik Rao",
      fields: { college: "IIT Madras" },
    });
  });

  it("accepts flat keys, drops unknown keys and caps long values", () => {
    const reading = parseDocReading(
      JSON.stringify({ name: "Asha", role: "Mentor", address: "x", college: "y".repeat(900) }),
      FIELDS
    );
    expect(reading?.fullNameEn).toBe("Asha");
    expect(Object.keys(reading?.fields ?? {})).toEqual(["college", "role"]);
    expect(reading?.fields.college.length).toBe(MAX_FIELD_CHARS);
  });

  it("returns null for text with no JSON object, broken JSON, or an array", () => {
    expect(parseDocReading("I could not read this.", FIELDS)).toBeNull();
    expect(parseDocReading('{"fullNameEn": "Asha", ', FIELDS)).toBeNull();
    expect(parseDocReading("[1, 2]", FIELDS)).toBeNull();
  });
});

describe("flag reasons and status", () => {
  const first = { fullNameEn: "Kartik Rao", fields: { college: "IIT Madras", role: "Mentor" } };

  it("gives no reasons when the second model agrees after normalising", () => {
    const second = { fullNameEn: "KARTIK RAO", fields: { college: "IIT, Madras", role: "mentor" } };
    expect(compareReadings(first, second, FIELDS)).toEqual([]);
  });

  it("names each value the second model read differently", () => {
    const second = { fullNameEn: "Karthik Rao", fields: { college: "IIT Bombay" } };
    expect(compareReadings(first, second, FIELDS)).toEqual([
      'Second model read name as "Karthik Rao", first model read "Kartik Rao"',
      'Second model read college as "IIT Bombay", first model read "IIT Madras"',
      'Second model found no role, first model read "Mentor"',
    ]);
    expect(
      compareReadings({ fullNameEn: "A", fields: {} }, { fullNameEn: "A", fields: { role: "Judge" } }, FIELDS)
    ).toEqual(['Second model read role as "Judge", first model found none']);
  });

  it("writes a Prism reason for the middle and low bands only", () => {
    const base = { isMatch: true, probability: 0.54, verdict: "needs_review" as const };
    expect(prismFlagReason(base, "Karthik", "Kartik")).toBe(
      'Prism confidence 0.54: spoken "Karthik" vs document "Kartik"'
    );
    expect(
      prismFlagReason({ isMatch: false, probability: 0.1, verdict: "mismatch" }, "A", "B")
    ).toBe('Prism confidence 0.10: spoken "A" vs document "B"');
    expect(
      prismFlagReason({ isMatch: true, probability: 0.93, verdict: "auto_match" }, "A", "A")
    ).toBeNull();
  });

  it("keeps the spoken value, flags a differing document, and reports missing fields", () => {
    const merged = mergeFields({ college: "IIT Madras" }, { College: "IIT Bombay" }, FIELDS);
    expect(merged.fields).toEqual({ college: "IIT Bombay" });
    expect(merged.reasons).toEqual([
      'Spoken college "IIT Bombay" differs from document "IIT Madras"',
      "Missing required field: role",
    ]);
    expect(mergeFields({ college: "IIT Madras" }, { role: "Mentor" }, FIELDS)).toEqual({
      fields: { college: "IIT Madras", role: "Mentor" },
      reasons: [],
    });
  });

  it("is flagged when any reason exists, else pending", () => {
    expect(decideStatus([])).toBe("pending");
    expect(decideStatus(["Missing required field: role"])).toBe("flagged");
  });
});
