import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/agnipariksha/submit/route";
import { MAX_CLIP_BYTES, SLOTS, spellingProblem } from "@/lib/agnipariksha/items";
import { verifyJudgeToken } from "@/lib/agnipariksha/judge-link";
import { volunteerIdFor } from "@/lib/agnipariksha/submit";
import { resetRateLimits } from "@/lib/intake/guards";

const dbQuery = vi.hoisted(() => vi.fn());
vi.mock("@/lib/db/pool", () => ({ dbQuery }));

const KEY = "11111111-1111-4111-8111-111111111111";
const FULL_NAME = { slot: "full_name", expectedEn: "Karthik Rao", expectedNative: "கார்த்திக் ராவ்" };
const HOMETOWN = { slot: "hometown", expectedEn: "Madurai", expectedNative: "மதுரை" };
const clip = (bytes = 20, type = "audio/webm") => new File([new Uint8Array(bytes)], "a", { type });

const answers = (change: Record<string, unknown> = {}) => ({
  key: KEY, languageCode: "ta-IN", agreed: true, items: [FULL_NAME], ...change,
});

async function submit(body: unknown, clips: Record<string, File> = { full_name: clip() }, length?: string | null, address?: string) {
  const form = new FormData();
  form.append("answers", typeof body === "string" ? body : JSON.stringify(body));
  for (const [slot, file] of Object.entries(clips)) form.append(`audio_${slot}`, file);
  const packed = new Request("http://x", { method: "POST", body: form });
  const bytes = await packed.arrayBuffer();
  const headers = new Headers({ "content-type": packed.headers.get("content-type")! });
  if (length !== null) headers.set("content-length", length ?? String(bytes.byteLength));
  if (address) headers.set("x-forwarded-for", address);
  const response = await POST(new Request("http://x/api/agnipariksha/submit", { method: "POST", headers, body: bytes }));
  return { status: response.status, headers: response.headers, body: await response.json() };
}

const saved = () => dbQuery.mock.calls[0][1] as unknown[];

beforeEach(() => {
  vi.stubEnv("AUTH_SECRET", "a-test-secret-that-is-long-enough-1234");
  resetRateLimits();
  dbQuery.mockReset().mockResolvedValue({ rows: [], rowCount: 1 });
});

describe("POST /api/agnipariksha/submit", () => {
  it("saves everything in one statement and returns the private link", async () => {
    const { status, body } = await submit(answers({ items: [FULL_NAME, HOMETOWN] }), { full_name: clip(), hometown: clip(30, "audio/mp4") });
    expect(status).toBe(201);
    expect(Object.keys(body)).toEqual(["judgePath"]);
    const token = new URL(body.judgePath, "http://x").searchParams.get("t");
    expect(verifyJudgeToken(token)).toBe(volunteerIdFor(KEY));
    expect(dbQuery).toHaveBeenCalledTimes(1);
    expect(saved().slice(0, 3)).toEqual([volunteerIdFor(KEY), "Karthik Rao", "ta-IN"]);
    expect(saved()[6]).toEqual(["own_name", "hometown"]);
    expect(saved()[10]).toEqual(["audio/webm", "audio/mp4"]);
  });

  it("keeps both permissions off unless they are given", async () => {
    await submit(answers());
    expect(saved().slice(3, 5)).toEqual([false, false]);
    dbQuery.mockClear();
    await submit(answers({ consentPublishAudio: true }));
    expect(saved().slice(3, 5)).toEqual([false, true]);
  });

  it("gives the same link for the same key and another for another key", async () => {
    const first = await submit(answers());
    const again = await submit(answers());
    const other = await submit(answers({ key: "22222222-2222-4222-8222-222222222222" }));
    expect(again.body).toEqual(first.body);
    expect(other.body).not.toEqual(first.body);
  });

  it("never uses the key as the id", async () => {
    // Otherwise someone who learned an id could ask for that person's link.
    expect(volunteerIdFor(KEY)).not.toBe(KEY);
    const { body } = await submit(answers({ key: volunteerIdFor(KEY) }));
    expect(body.judgePath).not.toContain(volunteerIdFor(KEY));
  });

  it.each([
    ["not JSON", "{"],
    ["no agreement", answers({ agreed: false })],
    ["a permission that is not true or false", answers({ consentPublishName: "true" })],
    ["no full name", answers({ items: [HOMETOWN] })],
    ["the same item twice", answers({ items: [FULL_NAME, FULL_NAME] })],
    ["an unknown item", answers({ items: [FULL_NAME, { ...HOMETOWN, slot: "aadhaar" }] })],
    ["an unknown language", answers({ languageCode: "fr-FR" })],
    ["a key that is not random", answers({ key: "1" })],
  ])("refuses %s", async (_name, body) => {
    expect((await submit(body)).status).toBe(400);
    expect(dbQuery).not.toHaveBeenCalled();
  });

  it.each([
    ["the wrong script", { ...FULL_NAME, expectedNative: "कार्तिक" }, clip(), 422],
    ["a missing recording", FULL_NAME, clip(0), 422],
    ["a long recording", FULL_NAME, clip(MAX_CLIP_BYTES + 1), 413],
    ["another kind of file", FULL_NAME, clip(20, "video/webm"), 415],
  ])("refuses %s, names the item and saves nothing", async (_name, item, file, status) => {
    const reply = await submit(answers({ items: [item] }), { full_name: file });
    expect(reply.status).toBe(status);
    expect(reply.body.error).toMatch(/^Your full name: /);
    expect(JSON.stringify(reply.body)).not.toContain("Karthik");
    expect(dbQuery).not.toHaveBeenCalled();
  });

  it("checks the size before reading", async () => {
    expect((await submit(answers(), undefined, null)).status).toBe(411);
    expect((await submit(answers(), undefined, "99999999")).status).toBe(413);
  });

  it("limits how often one address can send", async () => {
    for (let i = 0; i < 20; i++) expect((await submit(answers())).status).toBe(201);
    const limited = await submit(answers());
    expect(limited.status).toBe(429);
    expect(Number(limited.headers.get("Retry-After"))).toBeGreaterThan(0);
  });

  it("limits all recordings together to 2 MB", async () => {
    const items = [FULL_NAME, HOMETOWN, { ...HOMETOWN, slot: "district" }];
    const most = { full_name: clip(MAX_CLIP_BYTES), hometown: clip(MAX_CLIP_BYTES - 1) };
    expect((await submit(answers({ items }), { ...most, district: clip(1) })).status).toBe(201);
    dbQuery.mockClear();
    expect((await submit(answers({ items }), { ...most, district: clip(2) })).status).toBe(413);
    expect(dbQuery).not.toHaveBeenCalled();
  });

  it("limits everyone together to 200 a day, without counting bad or failed ones", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    let sender = 0;
    const send = (body: unknown = answers()) => submit(body, undefined, undefined, `10.0.0.${sender++}`);
    expect((await send(answers({ agreed: false }))).status).toBe(400);
    dbQuery.mockRejectedValueOnce(new Error("down"));
    expect((await send()).status).toBe(500);
    for (let i = 0; i < 200; i++) expect((await send()).status).toBe(201);
    dbQuery.mockClear();
    const full = await send();
    expect([full.status, full.body.code]).toEqual([503, "FULL_TODAY"]);
    expect(Number(full.headers.get("Retry-After"))).toBeGreaterThan(3600);
    expect(dbQuery).not.toHaveBeenCalled();
    log.mockRestore();
  });

  it("does not repeat a name when saving fails", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    dbQuery.mockRejectedValue(new Error("Key (Karthik Rao) failed"));
    const { status, body } = await submit(answers());
    expect(status).toBe(500);
    expect(JSON.stringify([body, log.mock.calls])).not.toContain("Karthik");
    log.mockRestore();
  });
});

describe("spellingProblem", () => {
  it.each([
    ["Karthik Rao", "கார்த்திக் ராவ்", "ta-IN"],
    ["D'Souza-Rao", "डिसूज़ा", "hi-IN"],
    ["Sector 21", "सेक्टर २१", "mr-IN"],
  ] as const)("accepts %s", (en, native, language) => expect(spellingProblem(en, native, language)).toBeNull());

  it.each([
    ["कार्तिक", "कार्तिक", "hi-IN"],
    ["Karthik", "Karthik", "hi-IN"],
    ["Karthik", "", "hi-IN"],
    ["MG Road 560001", "एमजी रोड", "hi-IN"],
    ["MG Road", "एमजी रोड ५६०००१", "hi-IN"],
    ["Ravi 98 76-54 32 10", "रवि", "hi-IN"],
  ] as const)("refuses %s / %s", (en, native, language) => expect(spellingProblem(en, native, language)).not.toBeNull());

  it("has 12 different items", () => expect(new Set(SLOTS).size).toBe(12));
});
