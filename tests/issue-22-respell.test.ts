import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as postAccept } from "@/app/api/agnipariksha/respell/accept/route";
import { POST as postRespell } from "@/app/api/agnipariksha/respell/route";
import {
  acceptRespelling,
  mergeRespellings,
  parseRespellings,
  type RejectedName,
} from "@/lib/agnipariksha/respell";
import { resetRateLimits } from "@/lib/intake/guards";
import { nameLookupKeys, spokenName } from "@/lib/intake/voice-pipeline";
import {
  ITEM as RESULT,
  ITEM_2 as OTHER_RESULT,
  VOLUNTEER,
  json,
  judgeRequest,
  mockQuery,
  type FetchFn,
} from "./agnipariksha-helpers";

const name: RejectedName = { expectedEn: "Sravani", expectedNative: "श्रावणी", languageCode: "hi-IN" };
const nameRow = { expected_en: "Sravani", expected_native: "श्रावणी", native_language: "hi-IN" };

function mockSarvam(reply: string) {
  const fetchMock = vi.fn<FetchFn>(async (url) =>
    url.endsWith("/text-to-speech")
      ? json({ audios: ["UklGRg=="] })
      : json({ choices: [{ message: { content: reply } }] })
  );
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

beforeEach(() => {
  vi.stubEnv("SARVAM_API_KEY", "test-key");
  resetRateLimits();
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("other spellings", () => {
  it("refuses a link we did not sign", async () => {
    const query = mockQuery([]);
    const bad = () => judgeRequest({}, `${VOLUNTEER}.bad`);
    expect((await postRespell(bad())).status).toBe(401);
    expect((await postAccept(bad())).status).toBe(401);
    expect(query).not.toHaveBeenCalled();
  });

  it("keeps only new spellings in the right script", () => {
    const raw = '```json\n["श्रावणी", "श्रा वणी", "Sravani", "శ్రావణి", "श्रावणि", 5, "श्रावणि", "स्रावणी"]\n```';
    expect(parseRespellings(raw, name, ["स्रावणी"])).toEqual(["श्रा वणी", "श्रावणि"]);
    expect(parseRespellings("sorry, I cannot", name, [])).toEqual([]);
    expect(parseRespellings("[not json]", name, [])).toEqual([]);
    expect(parseRespellings(JSON.stringify(["श्".repeat(40)]), name, [])).toEqual([]);
  });

  it("drops broken letters and names with a part missing", () => {
    const full: RejectedName = { expectedEn: "Karthik Rao", expectedNative: "कार्तिक राव", languageCode: "hi-IN" };
    const raw = JSON.stringify(["कार-थ-िक राव", "कार्तिक", "कार-तिक राव", "कार्तिक राव कार्तिक राव"]);
    expect(parseRespellings(raw, full, [])).toEqual(["कार-तिक राव"]);
  });

  it("mixes the kinds of change and keeps three", () => {
    expect(mergeRespellings([["a1", "a2"], [], ["c1", "a1", "c3"]])).toEqual(["a1", "c1", "a2"]);
    expect(mergeRespellings([])).toEqual([]);
  });

  it("still answers when one of the questions to 105B fails", async () => {
    mockQuery([nameRow]);
    let asked = 0;
    vi.stubGlobal("fetch", vi.fn<FetchFn>(async (url) => {
      if (url.endsWith("/text-to-speech")) return json({ audios: ["UklGRg=="] });
      asked += 1;
      return asked === 1 ? json({}, 400) : json({ choices: [{ message: { content: '["श्रावणि"]' } }] });
    }));
    const body = await (await postRespell(judgeRequest({ resultId: RESULT }))).json();
    expect(body.suggestions.map((s: { respelling: string }) => s.respelling)).toEqual(["श्रावणि"]);
  });

  it("returns a clip for each, and accepts only what was offered", async () => {
    const query = mockQuery([nameRow]);
    mockSarvam('["श्रा वणी", "श्रावणि"]');
    const { suggestions } = await (await postRespell(judgeRequest({ resultId: RESULT }))).json();
    expect(suggestions).toHaveLength(2);
    expect(suggestions[0]).toMatchObject({ respelling: "श्रा वणी", audioBase64: "UklGRg==" });

    query.mockClear();
    const { respelling, offer } = suggestions[0];
    expect((await postAccept(judgeRequest({ resultId: RESULT, respelling: "गाली", offer }))).status).toBe(400);
    expect((await postAccept(judgeRequest({ resultId: OTHER_RESULT, respelling, offer }))).status).toBe(400);
    expect(query).not.toHaveBeenCalled();
    expect((await postAccept(judgeRequest({ resultId: RESULT, respelling, offer }))).status).toBe(200);
    expect(query.mock.calls[0][1]).toEqual([RESULT, VOLUNTEER, respelling]);
  });

  it("saves the fix the way the card read-back looks it up", async () => {
    const query = mockQuery([], 1);
    await acceptRespelling(VOLUNTEER, RESULT, "श्रा वणी");
    // The English spelling is the key, so any card with that name finds the fix.
    expect(query.mock.calls[0][0]).toMatch(/SELECT expected_en, native_language, \$3, id FROM fixed/);
    const fix = { original_name: name.expectedEn, accepted_respelling: "श्रा वणी" };
    expect(nameLookupKeys("Sravani Reddy", "श्रावणी रेड्डी")).toContain(fix.original_name.toLowerCase());
    expect(spokenName("Sravani Reddy", "श्रावणी रेड्डी", [fix])).toBe("श्रा वणी रेड्डी");
  });

  it("never offers a spelling that is too long to save", () => {
    const long = { ...name, expectedNative: "क".repeat(190) };
    expect(parseRespellings(JSON.stringify(["क".repeat(201)]), long, [])).toEqual([]);
    expect(parseRespellings(JSON.stringify(["क".repeat(200)]), long, [])).toHaveLength(1);
  });

  it("says yes again when the same choice is sent twice, but not for another one", async () => {
    const query = mockQuery([], 0);
    query.mockResolvedValueOnce({ rows: [], rowCount: 0 } as never);
    query.mockResolvedValueOnce({ rows: [{}], rowCount: 1 } as never);
    expect(await acceptRespelling(VOLUNTEER, RESULT, "श्रा वणी")).toBe(true);
    expect(query.mock.calls[1][1]).toEqual([RESULT, VOLUNTEER, "श्रा वणी"]);
    expect(await acceptRespelling(VOLUNTEER, RESULT, "श्रवणी")).toBe(false);
  });

  it("spends nothing on a name that was not rejected", async () => {
    mockQuery([]);
    const fetchMock = mockSarvam("[]");
    expect((await postRespell(judgeRequest({ resultId: RESULT }))).status).toBe(404);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("asks to try again when nothing usable came back", async () => {
    mockQuery([nameRow]);
    mockSarvam("I do not know");
    expect((await (await postRespell(judgeRequest({ resultId: RESULT }))).json()).code).toBe("NO_SUGGESTION");
  });

  it("limits how often a volunteer can ask", async () => {
    mockQuery([]);
    for (let i = 0; i < 8; i++) await postRespell(judgeRequest({ resultId: RESULT }));
    expect((await postRespell(judgeRequest({ resultId: RESULT }))).status).toBe(429);
  });
});
