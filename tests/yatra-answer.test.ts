import { beforeEach, describe, expect, it, vi } from "vitest";

const dbQuery = vi.hoisted(() => vi.fn());
vi.mock("@/lib/db/pool", () => ({ dbQuery }));

import { POST } from "@/app/api/yatra/answer/route";
import { resetRateLimits } from "@/lib/intake/guards";
import { changedStops } from "@/lib/yatra/names";
import { STOPS, STOP_IDS } from "@/lib/yatra/stops";

const GOOD = { spellings: 3, ownSpellings: 2, changedAt: ["kolkata", "bengaluru"], brokeAt: "bengaluru" };
const send = (body: unknown) =>
  POST(new Request("http://test/api/yatra/answer", { method: "POST", body: JSON.stringify(body) }));

beforeEach(() => {
  resetRateLimits();
  dbQuery.mockReset().mockResolvedValue({ rows: [], rowCount: 1 });
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("POST /api/yatra/answer", () => {
  it("saves the counts and nothing else", async () => {
    expect((await send(GOOD)).status).toBe(201);
    expect(dbQuery.mock.calls[0][1]).toEqual([3, 2, ["kolkata", "bengaluru"], "bengaluru"]);
  });

  it("accepts a name that never changed", async () => {
    expect((await send({ spellings: 1, ownSpellings: 1, changedAt: [], brokeAt: null })).status).toBe(201);
  });

  it.each([
    ["a name", { ...GOOD, name: "Jyotsna Deshmukh" }],
    ["an unknown stop", { ...GOOD, brokeAt: "Jyotsna" }],
    ["more own spellings than were seen", { ...GOOD, ownSpellings: 4 }],
    ["the same stop twice", { ...GOOD, changedAt: ["kolkata", "kolkata"] }],
    ["new spellings that no stop made", { ...GOOD, changedAt: ["kolkata"] }],
    ["a break without a change", { spellings: 1, ownSpellings: 1, changedAt: [], brokeAt: "kolkata" }],
    ["a break at a stop that changed nothing", { ...GOOD, brokeAt: "chennai" }],
    ["nothing", null],
  ])("refuses %s", async (_what, body) => {
    expect((await send(body)).status).toBe(400);
    expect(dbQuery).not.toHaveBeenCalled();
  });

  it("says so when the answer could not be saved", async () => {
    dbQuery.mockRejectedValue(new Error("down"));
    expect((await send(GOOD)).status).toBe(503);
  });

  it("stops one visitor after ten answers", async () => {
    for (let i = 0; i < 10; i++) await send(GOOD);
    expect((await send(GOOD)).status).toBe(429);
  });
});

describe("changedStops", () => {
  it("compares each stop with the spelling that arrived there", () => {
    expect(changedStops("Ram", ["ram", "Raam", "Raam", "Ram"])).toEqual([1, 3]);
  });

  it("uses the same stops as the route", () => {
    expect(STOPS.map((stop) => stop.id)).toEqual([...STOP_IDS]);
  });
});
