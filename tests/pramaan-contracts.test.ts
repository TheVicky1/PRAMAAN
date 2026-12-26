import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  LANGUAGE_BY_CODE,
  SUPPORTED_LANGUAGES,
  resolveSarvamLanguageCode,
} from "@/types/pramaan";

describe("PRAMAAN language contracts", () => {
  it("defines all 10 required Indian languages", () => {
    expect(SUPPORTED_LANGUAGES).toHaveLength(10);
    const codes = SUPPORTED_LANGUAGES.map((l) => l.code);
    expect(codes).toEqual([
      "hi-IN",
      "ta-IN",
      "te-IN",
      "kn-IN",
      "ml-IN",
      "bn-IN",
      "mr-IN",
      "gu-IN",
      "pa-IN",
      "od-IN",
    ]);
  });

  it("handles Odia STT vs TTS/Translate endpoint code quirk", () => {
    expect(resolveSarvamLanguageCode("od-IN", "stt")).toBe("or-IN");
    expect(resolveSarvamLanguageCode("od-IN", "tts")).toBe("od-IN");
    expect(resolveSarvamLanguageCode("od-IN", "translate")).toBe("od-IN");
    expect(resolveSarvamLanguageCode("od-IN", "llm")).toBe("od-IN");
  });

  it("maps every language code in LANGUAGE_BY_CODE", () => {
    for (const lang of SUPPORTED_LANGUAGES) {
      expect(LANGUAGE_BY_CODE[lang.code]).toEqual(lang);
      expect(lang.nativeName.length).toBeGreaterThan(0);
    }
  });
});

describe("PostgreSQL schema", () => {
  it("declares all 7 PRAMAAN and Agnipariksha tables", () => {
    const schema = readFileSync(
      path.resolve(process.cwd(), "src/lib/db/schema.sql"),
      "utf8"
    );
    const requiredTables = [
      "organisers",
      "events",
      "cards",
      "agnipariksha_volunteers",
      "agnipariksha_items",
      "agnipariksha_results",
      "pronunciation_fixes",
    ];
    for (const table of requiredTables) {
      expect(schema).toContain(`CREATE TABLE IF NOT EXISTS ${table}`);
    }
  });
});
