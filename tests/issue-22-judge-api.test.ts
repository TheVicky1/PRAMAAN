import { afterEach, describe, expect, it, vi } from "vitest";
import { callJudge } from "@/components/agnipariksha/judge-api";

afterEach(() => vi.unstubAllGlobals());

const reply = (body: string, status = 200) =>
  vi.stubGlobal("fetch", vi.fn(async () => new Response(body, { status })));

describe("callJudge", () => {
  it("asks to try again when a good reply is cut off", async () => {
    reply('{"suggestions":[');
    await expect(callJudge("t", "respell", { json: {} })).rejects.toThrow(/try again/i);
  });

  it("passes on our error text and code", async () => {
    reply('{"error":"Choose one.","code":"INVALID_BODY"}', 400);
    await expect(callJudge("t", "x")).rejects.toMatchObject({ message: "Choose one.", code: "INVALID_BODY" });
    reply("<html>", 502);
    await expect(callJudge("t", "x")).rejects.toThrow(/went wrong/i);
  });
});
