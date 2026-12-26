import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as createEvent } from "@/app/api/events/route";
import { POST as previewTheme } from "@/app/api/events/preview/route";
import * as sessionModule from "@/lib/auth/session";
import * as poolModule from "@/lib/db/pool";
import { DEFAULT_THEME } from "@/lib/events/theme";
import * as sarvam from "@/lib/sarvam";

const EVENT_ID = "11111111-1111-4111-8111-111111111111";
const THEME = {
  primaryColor: "#0b6f67",
  accentColor: "#ffc72c",
  badgeStyle: "classic" as const,
  fields: ["name", "college"],
};
const PNG = "data:image/png;base64,iVBORw0KGgo=";

let organiserCount = 0;
const chat = vi.spyOn(sarvam, "chatComplete");
const db = vi.spyOn(poolModule, "dbQuery");
const session = vi.spyOn(sessionModule, "getAuthenticatedOrganiser");

function post(handler: (request: Request) => Promise<Response>, body: unknown) {
  return handler(
    new Request("http://localhost/api/events", { method: "POST", body: JSON.stringify(body) })
  );
}

beforeEach(() => {
  vi.stubEnv("SARVAM_API_KEY", "test-key");
  // A new organiser per test, so the preview limit never carries over.
  session.mockResolvedValue({
    organiserId: `organiser-${++organiserCount}`,
    email: "host@example.com",
    name: "Host",
    exp: 9999999999,
  });
  chat.mockResolvedValue(JSON.stringify(THEME));
  db.mockImplementation(async (_sql, params = []) => ({
    rows: [
      {
        id: EVENT_ID,
        organiser_id: params[0],
        name: params[1],
        prompt: params[2],
        theme_config: JSON.parse(String(params[3])),
        logo_url: params[4],
        hashtag: params[5],
        social_handles: params[6],
        created_at: "2026-12-27T00:00:00Z",
      },
    ],
  }) as never);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

describe("POST /api/events/preview", () => {
  const input = { name: "Sangam Tech Fest", prompt: "Green badge for mentors" };

  it("refuses signed-out visitors without calling the AI", async () => {
    session.mockResolvedValue(null);
    expect((await post(previewTheme, input)).status).toBe(401);
    expect(chat).not.toHaveBeenCalled();
  });

  it("blocks government ID lookalikes without calling the AI", async () => {
    const response = await post(previewTheme, { ...input, prompt: "Aadhaar style card" });
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ code: "GOV_ID_BLOCKED" });
    expect(chat).not.toHaveBeenCalled();
  });

  it("blocks a government ID field the AI came up with", async () => {
    chat.mockResolvedValue(JSON.stringify({ ...THEME, fields: ["name", "Aadhaar number"] }));
    const response = await post(previewTheme, input);
    expect(response.status).toBe(400);
    expect((await response.json()).code).toBe("GOV_ID_BLOCKED");
  });

  it("returns the generated theme and saves nothing", async () => {
    const response = await post(previewTheme, input);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ themeConfig: THEME, generated: true });
    expect(db).not.toHaveBeenCalled();
  });

  it("falls back to the standard theme, and says so, when the AI fails", async () => {
    chat.mockRejectedValue(new Error("down"));
    expect(await (await post(previewTheme, input)).json()).toEqual({
      themeConfig: DEFAULT_THEME,
      generated: false,
    });
  });

  it("never returns an empty or oversized field list", async () => {
    chat.mockResolvedValue(JSON.stringify({ ...THEME, fields: ["  ", "x".repeat(90)] }));
    const { themeConfig } = await (await post(previewTheme, input)).json();
    expect(themeConfig.fields).toEqual(["x".repeat(40)]);
    chat.mockResolvedValue(JSON.stringify({ ...THEME, fields: ["  "] }));
    const empty = await (await post(previewTheme, input)).json();
    expect(empty.themeConfig.fields).toEqual(DEFAULT_THEME.fields);
  });

  it("allows 10 previews a minute", async () => {
    for (let i = 0; i < 10; i++) expect((await post(previewTheme, input)).status).toBe(200);
    const blocked = await post(previewTheme, input);
    expect(blocked.status).toBe(429);
    expect(Number(blocked.headers.get("Retry-After"))).toBeGreaterThan(0);
  });
});

describe("POST /api/events with a previewed theme and a logo", () => {
  const input = { name: "Sangam Tech Fest", prompt: "Green badge for mentors" };

  it("saves exactly the previewed theme without asking the AI again", async () => {
    const response = await post(createEvent, { ...input, themeConfig: THEME });
    expect(response.status).toBe(201);
    expect((await response.json()).event.themeConfig).toEqual(THEME);
    expect(chat).not.toHaveBeenCalled();
  });

  it("saves the chosen language and college name", async () => {
    const themeConfig = { ...THEME, badgeStyle: "arch", language: "od-IN", hostName: "Ravenshaw University" };
    const response = await post(createEvent, { ...input, themeConfig });
    expect((await response.json()).event.themeConfig).toEqual(themeConfig);
  });

  it("checks the college name for government IDs and rejects unknown languages", async () => {
    const blocked = await post(createEvent, { ...input, themeConfig: { ...THEME, hostName: "Passport Office" } });
    expect((await blocked.json()).code).toBe("GOV_ID_BLOCKED");
    expect((await post(createEvent, { ...input, themeConfig: { ...THEME, language: "fr-FR" } })).status).toBe(400);
    expect(db).not.toHaveBeenCalled();
  });

  it("still generates a theme when none is sent", async () => {
    expect((await post(createEvent, input)).status).toBe(201);
    expect(chat).toHaveBeenCalledOnce();
  });

  it("checks the theme's field names for government IDs", async () => {
    const response = await post(createEvent, {
      ...input,
      themeConfig: { ...THEME, fields: ["name", "Aadhaar number"] },
    });
    expect(response.status).toBe(400);
    expect((await response.json()).code).toBe("GOV_ID_BLOCKED");
    expect(db).not.toHaveBeenCalled();
  });

  it("checks field names the AI came up with, too", async () => {
    chat.mockResolvedValue(JSON.stringify({ ...THEME, fields: ["name", "Aadhaar number"] }));
    expect((await post(createEvent, input)).status).toBe(400);
    expect(db).not.toHaveBeenCalled();
  });

  it("rejects a theme with an invalid colour", async () => {
    const themeConfig = { ...THEME, primaryColor: "red;background:url(x)" };
    expect((await post(createEvent, { ...input, themeConfig })).status).toBe(400);
  });

  it.each([
    ["a script address", "javascript:alert(1)"],
    ["an SVG upload", "data:image/svg+xml;base64,PHN2Zz4="],
    ["an oversized upload", `data:image/png;base64,${"A".repeat(100_000)}`],
  ])("rejects %s as a logo", async (_label, logoUrl) => {
    expect((await post(createEvent, { ...input, themeConfig: THEME, logoUrl })).status).toBe(400);
    expect(db).not.toHaveBeenCalled();
  });

  it.each([PNG, "https://example.com/logo.png", null])("accepts %s as a logo", async (logoUrl) => {
    const response = await post(createEvent, { ...input, themeConfig: THEME, logoUrl });
    expect(response.status).toBe(201);
    expect((await response.json()).event.logoUrl).toBe(logoUrl);
  });
});
