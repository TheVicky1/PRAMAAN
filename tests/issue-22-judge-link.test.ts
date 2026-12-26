import { describe, expect, it } from "vitest";
import { createJudgeToken, judgePath, verifyJudgeToken } from "@/lib/agnipariksha/judge-link";
import { signSessionToken } from "@/lib/auth/session";
import { ITEM, VOLUNTEER } from "./agnipariksha-helpers";

describe("private judge link", () => {
  it("accepts only the token signed for that volunteer", () => {
    const token = createJudgeToken(VOLUNTEER);
    expect(verifyJudgeToken(token)).toBe(VOLUNTEER);
    expect(judgePath(VOLUNTEER)).toBe(`/agnipariksha/judge?t=${token}`);
    const signature = token.split(".")[1];
    for (const bad of [null, "", VOLUNTEER, `${ITEM}.${signature}`, `${token}x`, `${token}.x`]) {
      expect(verifyJudgeToken(bad)).toBeNull();
    }
  });

  it("does not accept an organiser session token", () => {
    expect(verifyJudgeToken(signSessionToken({ organiserId: VOLUNTEER, email: "a@b.c", name: "A" }))).toBeNull();
  });
});
