import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as postRead } from "@/app/api/agnipariksha/read/route";
import { createJudgeToken } from "@/lib/agnipariksha/judge-link";
import { letterFields, letterLabel } from "@/lib/agnipariksha/read";
import { resetRateLimits } from "@/lib/intake/guards";
import { ITEM, ITEM_2, VOLUNTEER, json, mockDb, type FetchFn } from "./agnipariksha-helpers";

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);

beforeEach(() => {
  vi.stubEnv("SARVAM_API_KEY", "test-key");
  resetRateLimits();
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("POST /api/agnipariksha/read", () => {
  const letterRows = [
    { id: ITEM, native_language: "hi-IN", item_type: "own_name", expected_native: "कार्तिक राव", done: false },
    { id: ITEM_2, native_language: "hi-IN", item_type: "parent_name", expected_native: "मीरा राव", done: false },
  ];

  function upload(options: { photo?: Buffer; token?: string; acceptMissing?: boolean; length?: string } = {}) {
    const form = new FormData();
    form.append("photo", new Blob([new Uint8Array(options.photo ?? PNG)], { type: "image/png" }), "x.png");
    if (options.acceptMissing) form.append("acceptMissing", "true");
    return postRead(
      new Request("http://localhost/api/agnipariksha/read", {
        method: "POST",
        headers: {
          "x-judge-token": options.token ?? createJudgeToken(VOLUNTEER),
          "content-length": options.length ?? "1000",
        },
        body: form,
      })
    );
  }

  function mockDocumentAi(result: Record<string, string>) {
    const fetchMock = vi.fn<FetchFn>(async (url) =>
      url.endsWith("/results")
        ? json({ status: "completed", result })
        : json({ job_id: "job-12345678", status: "completed" })
    );
    vi.stubGlobal("fetch", fetchMock);
    return fetchMock;
  }

  it("numbers repeated labels", () => {
    const rows = [letterRows[0], letterRows[1], { ...letterRows[1], id: "x" }];
    expect(letterFields(rows as Parameters<typeof letterFields>[0]).map((f) => f.field)).toEqual([
      "own_name",
      "parent_name",
      "parent_name_2",
    ]);
  });

  it("checks every name with one job and records each result", async () => {
    const db = mockDb(letterRows);
    const fetchMock = mockDocumentAi({ own_name: "कार्तिक राव", parent_name: "मीना राव" });
    const res = await upload();
    expect(await res.json()).toEqual({ status: "recorded", recorded: 2, autoPassed: 1 });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(db.inserts.map((row) => row.slice(0, 4))).toEqual([
      [ITEM, "read", "कार्तिक राव", true],
      [ITEM_2, "read", "मीना राव", false],
    ]);
  });

  it("asks for a new photo before counting a missing name", async () => {
    const db = mockDb(letterRows);
    mockDocumentAi({ own_name: "कार्तिक राव" });
    const res = await upload();
    expect(res.status).toBe(422);
    expect((await res.json()).missing).toEqual(["parent_name"]);
    expect(db.inserts).toHaveLength(0);

    expect((await (await upload({ acceptMissing: true })).json()).recorded).toBe(2);
    expect(db.inserts[1].slice(0, 4)).toEqual([ITEM_2, "read", "", false]);
  });

  it("never records a photo with no readable names", async () => {
    const db = mockDb(letterRows);
    mockDocumentAi({});
    expect((await upload({ acceptMissing: true })).status).toBe(422);
    expect(db.inserts).toHaveLength(0);
  });

  it("refuses bad links, sizes, types and repeats before calling Sarvam", async () => {
    mockDb(letterRows.map((row) => ({ ...row, done: true })));
    const fetchMock = mockDocumentAi({});
    expect((await upload({ token: `${VOLUNTEER}.bad` })).status).toBe(401);
    expect((await upload({ length: "" })).status).toBe(411);
    expect((await upload({ length: String(6 * 1024 * 1024) })).status).toBe(413);
    expect((await upload({ photo: Buffer.from("not an image") })).status).toBe(415);
    expect((await upload()).status).toBe(409);
    expect((await upload()).status).toBe(409);
    // The bad link above is refused before it can use up the allowance.
    expect((await upload()).status).toBe(429);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects negative or non-numeric Content-Length with 411", async () => {
    const token2 = createJudgeToken("44444444-4444-4444-8444-444444444444");
    expect((await upload({ token: token2, length: "-1" })).status).toBe(411);
    expect((await upload({ token: token2, length: "0" })).status).toBe(411);
    expect((await upload({ token: token2, length: "abc" })).status).toBe(411);
  });
});

it("prints letter labels in plain words", () => {
  expect(letterLabel("own_name")).toBe("Own name");
  expect(letterLabel("parent_name_2")).toBe("Parent name 2");
});
