import { describe, expect, it } from "vitest";
import { containsName, sameName } from "@/lib/agnipariksha/match";
import practice from "@/lib/agnipariksha/practice-run.json";

describe("the practice run", () => {
  it("has verdicts that match its own answers", () => {
    for (const { en, native, write, say } of practice.names) {
      expect(write.passed, en).toBe(sameName(write.output, native));
      expect(say.passed, en).toBe(containsName(say.output, native) || containsName(say.output, en));
    }
  });
});
