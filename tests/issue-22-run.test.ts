import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as postRun } from "@/app/api/agnipariksha/run/route";
import { spokenSentence } from "@/lib/agnipariksha/runner";
import { SUPPORTED_LANGUAGES } from "@/types/pramaan";
import { ITEM, ITEM_2, json, mockDb, type FetchFn } from "./agnipariksha-helpers";

const WAV = Buffer.from("RIFF-fake-clip");

const item = {
  id: ITEM,
  native_language: "hi-IN",
  expected_en: "Karthik Rao",
  expected_native: "कार्तिक राव",
  audio_data: Buffer.from("owner-clip"),
  audio_mime: "audio/webm;codecs=opus",
};

function run(body: unknown, key = "run-key"): Promise<Response> {
  return postRun(
    new Request("http://localhost/api/agnipariksha/run", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}` },
      body: JSON.stringify(body),
    })
  );
}

beforeEach(() => {
  vi.stubEnv("SARVAM_API_KEY", "test-key");
  vi.stubEnv("AGNIPARIKSHA_RUN_KEY", "run-key");
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("POST /api/agnipariksha/run", () => {
  it("needs the run key, and stays closed when none is configured", async () => {
    const db = mockDb([item]);
    expect((await run({ step: "hear" }, "wrong")).status).toBe(401);
    vi.stubEnv("AGNIPARIKSHA_RUN_KEY", "");
    expect((await run({ step: "hear" }, "")).status).toBe(401);
    expect(db.selects).toHaveLength(0);
  });

  it("rejects an unknown step and a batch over the limit", async () => {
    mockDb([]);
    expect((await run({ step: "read" })).status).toBe(400);
    expect((await run({ step: "hear", limit: 11 })).status).toBe(400);
  });

  it("Hear sends the owner's clip without hints and accepts either spelling", async () => {
    const db = mockDb([item]);
    const fetchMock = vi.fn<FetchFn>(async () => json({ transcript: "मेरा नाम Karthik Rao है" }));
    vi.stubGlobal("fetch", fetchMock);

    const body = await (await run({ step: "hear", limit: 1 })).json();
    expect(body).toEqual({ step: "hear", recorded: 1, autoPassed: 1, failed: [], nextCursor: ITEM });
    const form = fetchMock.mock.calls[0][1].body as FormData;
    expect(form.get("language_code")).toBe("hi-IN");
    expect(form.has("keyterms")).toBe(false);
    expect((form.get("file") as File).name).toBe("recording.webm");
    expect(db.inserts[0].slice(0, 4)).toEqual([ITEM, "hear", "मेरा नाम Karthik Rao है", true]);
  });

  it("Write is scored on the owner's native spelling, not on the round trip", async () => {
    const db = mockDb([item]);
    // Wrong native spelling that still comes back as the right English name.
    vi.stubGlobal("fetch", vi.fn(async (_url: string, init: RequestInit) => {
      const sent = JSON.parse(String(init.body)) as { source_language_code: string };
      return json({ transliterated_text: sent.source_language_code === "en-IN" ? "कार्थिक राव" : "Karthik Rao" });
    }));

    await run({ step: "write" });
    expect(db.inserts[0].slice(0, 5)).toEqual([ITEM, "write", "कार्थिक राव", false, "Karthik Rao"]);
  });

  it("Write saves nothing when Sarvam returns no text", async () => {
    const db = mockDb([item]);
    vi.stubGlobal("fetch", vi.fn(async () => json({})));
    const body = await (await run({ step: "write" })).json();
    expect(body.failed).toEqual([{ itemId: ITEM, error: "no_transliteration" }]);
    expect(db.inserts).toHaveLength(0);
  });

  it("Say speaks the native spelling and keeps the clip that was checked", async () => {
    const db = mockDb([item]);
    const fetchMock = vi.fn<FetchFn>(async (url) =>
      url.endsWith("/text-to-speech")
        ? json({ audios: [WAV.toString("base64")] })
        : json({ transcript: "नाम कार्तिक राव" })
    );
    vi.stubGlobal("fetch", fetchMock);

    await run({ step: "say" });
    expect(JSON.parse(String(fetchMock.mock.calls[0][1].body)).text).toBe("नाम: कार्तिक राव.");
    const [, step, output, passed, , audio, mime] = db.inserts[0];
    expect([step, output, passed, mime]).toEqual(["say", "नाम कार्तिक राव", true, "audio/wav"]);
    expect((audio as Buffer).equals(WAV)).toBe(true);
  });

  it("writes no row when a Sarvam call fails, and still runs the other items", async () => {
    const db = mockDb([item, { ...item, id: ITEM_2, native_language: "od-IN" }]);
    vi.stubGlobal("fetch", vi.fn(async (_url: string, init: RequestInit) =>
      (init.body as FormData).get("language_code") === "od-IN"
        ? json({ error: "bad request" }, 400)
        : json({ transcript: "कार्तिक राव" })
    ));

    const body = await (await run({ step: "hear", limit: 6 })).json();
    expect(body.recorded).toBe(1);
    expect(body.failed).toEqual([{ itemId: ITEM_2, error: "sarvam_400" }]);
    expect(body.nextCursor).toBeNull();
    expect(db.inserts.map((row) => row[0])).toEqual([ITEM]);
  });

  it("does not count a silent clip as a Hear failure", async () => {
    const db = mockDb([item]);
    vi.stubGlobal("fetch", vi.fn(async () => json({ transcript: "" })));
    const body = await (await run({ step: "hear" })).json();
    expect(body.failed[0].error).toBe("empty_transcript");
    expect(db.inserts).toHaveLength(0);
  });

  it("has a spoken sentence for every language", () => {
    for (const { code } of SUPPORTED_LANGUAGES) {
      expect(spokenSentence(" X ", code)).toMatch(/^\S+: X\.$/);
    }
  });
});
