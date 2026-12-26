import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import EventPage from "@/app/app/organiser/events/[eventId]/page";
import { QrCode } from "@/components/app/QrCode";
import { AuthPanel } from "@/components/organiser/AuthPanel";
import { BadgePreview } from "@/components/organiser/BadgePreview";
import { BADGE_DESIGNS, addDetail } from "@/components/organiser/badge-designs";
import { contrast, readableText } from "@/components/organiser/badge-colors";
import { listCards, listEvents, setCardStatus, signIn } from "@/components/organiser/organiser-api";
import { CardRow } from "@/components/organiser/ReviewQueue";
import { ACTIONS, describeMatch, firstQueue, groupCards, mergeCards } from "@/components/organiser/review-model";
import * as sessionModule from "@/lib/auth/session";
import * as poolModule from "@/lib/db/pool";
import { participantLink } from "@/lib/events/links";
import { classifyPrismBand } from "@/lib/sarvam/prism";
import type { CardRecord, CardStatus, EventThemeConfig } from "@/types/pramaan";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
  redirect: (to: string) => {
    throw new Error(`REDIRECT ${to}`);
  },
}));
vi.mock("next/headers", () => ({ headers: async () => new Headers({ host: "pramaan.test" }), cookies: vi.fn() }));

const card = (status: CardStatus, extra: Partial<CardRecord> = {}): CardRecord => ({
  id: `card-${status}`,
  eventId: "event",
  status,
  languageCode: "od-IN",
  fullNameEn: "Subhashree Mohapatra",
  fullNameNative: "ଶୁଭଶ୍ରୀ ମହାପାତ୍ର",
  fields: { college: "Ravenshaw University", role: "Speaker", team: "" },
  voiceClipUrl: null,
  clonedVoiceId: null,
  prismConfidence: 0.62,
  flagReasons: [],
  approvedBy: null,
  approvedAt: null,
  createdAt: "2026-12-27T00:00:00Z",
  ...extra,
});

const answer = (status: number, body: string) =>
  vi.stubGlobal("fetch", vi.fn(async () => new Response(body, { status })));

afterEach(() => vi.unstubAllGlobals());

describe("organiser API client", () => {
  it("survives an HTML error page", async () => {
    answer(500, "<!doctype html><h1>500</h1>");
    await expect(listEvents()).rejects.toMatchObject({ status: 500, message: "Something went wrong. Try again." });
  });

  it("never shows the text of a server fault", async () => {
    answer(500, JSON.stringify({ error: 'relation "events" does not exist' }));
    await expect(listEvents()).rejects.toThrow("Something went wrong. Try again.");
  });

  it("explains an ended session", async () => {
    answer(401, JSON.stringify({ error: "Unauthorized" }));
    await expect(listCards("e")).rejects.toMatchObject({ sessionEnded: true, message: "Your session ended. Sign in again." });
  });

  it("keeps the server's message for a wrong password", async () => {
    answer(401, JSON.stringify({ error: "Invalid email or password." }));
    await expect(signIn({ email: "a@b.co", password: "x" })).rejects.toMatchObject({ sessionEnded: false, message: "Invalid email or password." });
  });

  it("explains a lost connection", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    await expect(listEvents()).rejects.toThrow("Could not reach the server.");
  });

  it("sends the chosen action for one card", async () => {
    answer(200, JSON.stringify({ card: card("valid") }));
    expect((await setCardStatus("abc", "approve")).status).toBe("valid");
    expect(fetch).toHaveBeenCalledWith("/api/cards/abc", expect.objectContaining({ method: "PATCH", body: '{"action":"approve"}' }));
  });
});

describe("sign in", () => {
  it("labels its fields and lets password managers fill them", () => {
    const html = renderToStaticMarkup(createElement(AuthPanel));
    expect(html).toMatch(/<label for="email"/);
    expect(html).toMatch(/<label for="password"/);
    expect(html).toContain('autoComplete="email"');
    expect(html).toContain('autoComplete="current-password"');
  });

  it("can't put a password in the address bar before the page is ready", () => {
    const html = renderToStaticMarkup(createElement(AuthPanel));
    expect(html).toMatch(/<form [^>]*method="post"/);
    expect(html).toMatch(/<button type="submit" disabled=""/);
  });
});

describe("badge preview", () => {
  const theme: EventThemeConfig = { primaryColor: "#0b6f67", accentColor: "#ffc72c", badgeStyle: "modern", fields: ["name", "college", "team_name", "blood group"] };
  const render = (badgeStyle: EventThemeConfig["badgeStyle"]) =>
    renderToStaticMarkup(createElement(BadgePreview, { event: { name: "Sangam Tech Fest", logoUrl: null, themeConfig: { ...theme, badgeStyle, language: "ta-IN", hostName: "Vaigai College" } }, issuerName: "Sangam Club" }));

  it.each(["modern", "minimal", "classic", "woven", "arch", "bold"] as const)("shows everything the %s badge needs", (style) => {
    const html = render(style);
    for (const text of ["Sangam Tech Fest", "Vaigai College", "Ezhil Murugan", "எழில்", "முருகன்", "College", "Team name", "Blood group", "Issued by Sangam Club"]) {
      expect(html).toContain(text);
    }
    expect(html).toContain(`data-style="${style}"`);
  });

  it("follows the chosen language", () => {
    const html = renderToStaticMarkup(createElement(BadgePreview, { event: { name: "Fest", logoUrl: null, themeConfig: { ...theme, language: "od-IN" } }, issuerName: "Club" }));
    expect(html).toContain('lang="or"');
    expect(html).toContain("ଶୁଭଶ୍ରୀ ମହାପାତ୍ର");
  });

  it("offers different designs that all keep text readable", () => {
    expect(new Set(BADGE_DESIGNS.map(({ badgeStyle, primaryColor }) => badgeStyle + primaryColor)).size).toBe(BADGE_DESIGNS.length);
    for (const { primaryColor } of BADGE_DESIGNS) expect(contrast(primaryColor, readableText(primaryColor))).toBeGreaterThan(4.5);
  });

  it("adds a detail once and never more than fit", () => {
    expect(addDetail(["college"], " College ")).toEqual(["college"]);
    expect(addDetail([], "ROLE")).toEqual(["role"]);
    expect(addDetail([], "Full name")).toEqual([]);
    expect(addDetail(["college"], "Blood  group")).toEqual(["college", "Blood group"]);
    expect(addDetail(["a", "b", "c", "d", "e"], "f")).toHaveLength(5);
  });

  it("switches between ink and white text to stay readable", () => {
    expect(readableText("#fff3b0")).toBe("#1b1642");
    expect(readableText("#1b1642")).toBe("#ffffff");
    for (const color of ["#ff0000", "#808080", "#00ff00", "#1d4ed8", "#f59e0b", "#777777"]) {
      expect(contrast(color, readableText(color))).toBeGreaterThan(3.9);
    }
  });
});

describe("share link", () => {
  it("never doubles the slash", () => {
    expect(participantLink("abc", "https://x.com/")).toBe("https://x.com/participate/abc");
    expect(participantLink("abc", "https://x.com")).toBe("https://x.com/participate/abc");
  });

  it("draws a QR code with a name for screen readers", () => {
    const html = renderToStaticMarkup(createElement(QrCode, { value: "https://x.com/participate/abc", label: "Event QR" }));
    expect(html).toMatch(/^<svg[^>]*role="img"[^>]*aria-label="Event QR"/);
    expect(html).toContain("h1v1h-1z");
  });
});

describe("event page", () => {
  const id = "11111111-1111-4111-8111-111111111111";
  const open = (eventId: string) => EventPage({ params: Promise.resolve({ eventId }) });
  const session = vi.spyOn(sessionModule, "getAuthenticatedOrganiser");
  const db = vi.spyOn(poolModule, "dbQuery");
  const signedIn = { organiserId: "me", email: "host@example.com", name: "Host", exp: 9999999999 };

  it("sends signed-out visitors to sign in", async () => {
    session.mockResolvedValue(null);
    await expect(open(id)).rejects.toThrow("REDIRECT /app/organiser");
  });

  it("shows another organiser's event as missing", async () => {
    session.mockResolvedValue(signedIn);
    db.mockResolvedValue({ rows: [] } as never);
    await expect(open(id)).rejects.toThrow("NOT_FOUND");
    expect(db).toHaveBeenCalledWith(expect.stringContaining("organiser_id = $2"), [id, "me"]);
  });

  it("does not query the database for a malformed id", async () => {
    session.mockResolvedValue(signedIn);
    db.mockClear();
    await expect(open("demo")).rejects.toThrow("NOT_FOUND");
    expect(db).not.toHaveBeenCalled();
  });
});

describe("review queue", () => {
  it("opens on Flagged only when something is flagged", () => {
    expect(firstQueue([card("pending"), card("flagged")])).toBe("flagged");
    expect(firstQueue([card("valid")])).toBe("pending");
  });

  it("keeps rows in place when a refresh brings new cards", () => {
    const shown = [card("pending", { id: "a" }), card("pending", { id: "b" }), card("pending", { id: "gone" })];
    const latest = [card("flagged", { id: "new" }), card("valid", { id: "b" }), card("pending", { id: "a" })];
    expect(mergeCards(shown, latest).map(({ id, status }) => `${id} ${status}`)).toEqual(["a pending", "b valid", "new flagged"]);
  });

  it.each([[1, "good", "auto_match"], [0.8, "good", "auto_match"], [0.7999, "check", "needs_review"], [0.4, "check", "needs_review"], [0.39, "bad", "mismatch"], [0, "bad", "mismatch"]] as const)(
    "describes a score of %s in the same band as Prism",
    (score, tone, verdict) => {
      expect(describeMatch(score).tone).toBe(tone);
      expect(classifyPrismBand(true, score)).toBe(verdict);
    }
  );

  it("does not round a score up into the next band", () => {
    expect(describeMatch(0.7999).label).toBe("Names may differ, 79%");
    expect(describeMatch(0.29).label).toBe("Names differ, 29%");
    expect(describeMatch(null)).toEqual({ label: "Not compared", tone: "none" });
  });

  it("puts every card in one tab, with expired cards under revoked", () => {
    const groups = groupCards((["pending", "flagged", "valid", "expired", "revoked"] as const).map((status) => card(status)));
    expect(groups.revoked.map(({ status }) => status)).toEqual(["expired", "revoked"]);
    expect(Object.values(groups).flat()).toHaveLength(5);
  });

  it("offers only actions that make sense in each tab", () => {
    const labels = Object.fromEntries(Object.entries(ACTIONS).map(([queue, actions]) => [queue, actions.map(({ label }) => label)]));
    expect(labels).toEqual({ flagged: ["Approve", "Revoke"], pending: ["Approve", "Revoke"], valid: ["Revoke"], revoked: ["Approve again"] });
  });

  it("shows both names, every reason, and locks the buttons while busy", () => {
    const flagged = card("flagged", { flagReasons: ["college differs", "Native name needs a check"] });
    const html = renderToStaticMarkup(createElement(CardRow, { card: flagged, queue: "flagged", busy: true, onAct: vi.fn() }));
    for (const text of ["Subhashree Mohapatra", "ଶୁଭଶ୍ରୀ ମହାପାତ୍ର", 'lang="or"', "Ravenshaw University", "Names may differ, 62%", "college differs", "Native name needs a check"]) {
      expect(html).toContain(text);
    }
    expect(html).not.toContain("team:");
    expect(html.match(/<button[^>]*disabled=""/g)).toHaveLength(2);
  });
});
