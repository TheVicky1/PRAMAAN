import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET as getAudio } from "@/app/api/agnipariksha/audio/[resultId]/route";
import { POST as postJudge } from "@/app/api/agnipariksha/judge/route";
import { resetRateLimits } from "@/lib/intake/guards";
import { ITEM as RESULT, VOLUNTEER, judgeRequest, mockQuery } from "./agnipariksha-helpers";

beforeEach(resetRateLimits);

afterEach(() => {
  vi.restoreAllMocks();
});

describe("owner's answers", () => {
  it("refuses a link we did not sign", async () => {
    const query = mockQuery([]);
    const bad = judgeRequest({}, `${VOLUNTEER}.bad`);
    expect((await postJudge(bad)).status).toBe(401);
    expect((await getAudio(bad, { params: Promise.resolve({ resultId: RESULT }) })).status).toBe(401);
    expect(query).not.toHaveBeenCalled();
  });

  it("saves the answer only for this volunteer's own name", async () => {
    const query = mockQuery([], 1);
    const res = await postJudge(judgeRequest({ resultId: RESULT, passed: false }));
    expect(await res.json()).toEqual({ ownerPassed: false });
    expect(query.mock.calls[0][1]).toEqual([RESULT, VOLUNTEER, false]);
    expect(query.mock.calls[0][0]).toContain("i.volunteer_id = $2");
  });

  it("says so when nothing was changed", async () => {
    mockQuery([], 0);
    expect((await postJudge(judgeRequest({ resultId: RESULT, passed: true }))).status).toBe(404);
    expect((await postJudge(judgeRequest({ resultId: RESULT, passed: "yes" }))).status).toBe(400);
  });

  it("sends the clip without letting it be cached", async () => {
    mockQuery([{ audio_data: Buffer.from("clip"), audio_mime: "audio/wav" }]);
    const res = await getAudio(judgeRequest({}), { params: Promise.resolve({ resultId: RESULT }) });
    expect(await res.text()).toBe("clip");
    expect(res.headers.get("cache-control")).toBe("private, no-store");
  });
});
