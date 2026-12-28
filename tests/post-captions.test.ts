import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/post-captions/route";
import { PLATFORMS, RULES, TOPICS, X_LIMIT, firstSentence, lengthOnX, withEventTags, type Platform } from "@/lib/captions/platforms";
import { isWrittenIn, readyPosts } from "@/lib/captions/ready";
import { captionProblem, cleanLine, writePostCaptions, type PostRequest } from "@/lib/captions/write";
import type { PublicEvent } from "@/lib/events/public-event";
import { resetRateLimits } from "@/lib/intake/guards";
import { SUPPORTED_LANGUAGES } from "@/types/pramaan";

const { loadPublicEvent } = vi.hoisted(() => ({ loadPublicEvent: vi.fn() }));
vi.mock("@/lib/events/public-event", () => ({ loadPublicEvent }));

const eventId = "11111111-1111-4111-8111-111111111111";
const event = { id: eventId, name: "Sangam Tech Fest", hashtag: "#SangamTechFest", socialHandles: "@sangam" } as PublicEvent;
const post = (extra: Partial<PostRequest> = {}): PostRequest => ({ event, languageCode: "ta-IN", topic: "going", ...extra });

type Posts = Partial<Record<Platform, string>>;
const ENGLISH: Posts = {
  linkedin: "I am going to {event}. I would love to connect.",
  whatsapp: "Hey, I am going to {event}!",
  x: "I am going to {event}.",
  instagram: "Guess what? I am going to {event}!",
};
const TAMIL: Posts = {
  linkedin: "நான் {event} போறேன். பேசலாம்.",
  whatsapp: "ஹேய், நான் {event} போறேன்!",
  x: "நான் {event} போறேன்.",
  instagram: "தெரியுமா? நான் {event} போறேன்!",
};

interface Sarvam {
  english?: Posts;
  native?: Posts;
  madeUp?: Posts | Record<string, number>;
  fail?: "chat" | "prism";
}
let sent: { path: string; body: Record<string, unknown> }[];

/** Stand-in for Sarvam. The last entry of `tries` answers every later try. */
function sarvam(...tries: Sarvam[]) {
  let english = 0;
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    const path = new URL(url).pathname;
    const body = JSON.parse(String(init.body));
    sent.push({ path, body });
    const isEnglish = path.includes("chat") && body.messages[0].content.includes("posts in English");
    if (isEnglish) english++;
    const now = tries[Math.min(Math.max(english, 1), tries.length) - 1];
    if (path.includes("chat")) {
      if (now.fail === "chat") return Response.json({ error: "busy" }, { status: 503 });
      const posts = isEnglish ? now.english ?? ENGLISH : now.native ?? TAMIL;
      return Response.json({ choices: [{ message: { content: JSON.stringify(posts) } }] });
    }
    if (now.fail === "prism") return Response.json({}, { status: 500 });
    const answers = Object.keys(body.questions).map((key) => [key, { noul: (now.madeUp as Record<string, number>)?.[key] ?? 0.03 }]);
    return Response.json({ answers: Object.fromEntries(answers) });
  });
}

const call = (body: unknown) =>
  POST(new Request("http://test/api/post-captions", { method: "POST", body: typeof body === "string" ? body : JSON.stringify(body) }));
const good = { eventId, languageCode: "ta-IN", topic: "going" };

beforeEach(() => {
  sent = [];
  vi.stubEnv("SARVAM_API_KEY", "test-key");
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
  resetRateLimits();
  loadPublicEvent.mockReset().mockResolvedValue(event);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("length on X", () => {
  it("counts Indian scripts once and emoji twice, as X does", () => {
    expect(lengthOnX("Hello, world!")).toBe(13);
    expect(lengthOnX("Hello, world! 👋")).toBe(16);
    expect(lengthOnX("👨‍👩‍👧‍👦")).toBe(2);
    expect(lengthOnX("🙋🏽")).toBe(2);
    expect(lengthOnX("नमस्ते")).toBe(6);
    expect(lengthOnX("你好")).toBe(4);
  });

  it("leaves room for the event link", () => expect(X_LIMIT).toBe(256));
});

describe("event tags", () => {
  const many = { hashtag: "#a1 #b2 #c3 #d4 #e5 #f6", socialHandles: "@one, @two" };

  it.each(PLATFORMS)("keeps to the hashtag limit on %s", (platform) => {
    const out = withEventTags("Hello.", platform, many);
    expect(out.match(/#/g)).toHaveLength(RULES[platform].hashtags);
    expect(out).toContain("@one @two");
  });

  it("makes a hashtag and a handle from plain words", () => {
    expect(withEventTags("Hi.", "x", { hashtag: "Sangam Fest", socialHandles: "sangam" })).toBe("Hi. #SangamFest @sangam");
  });

  it("adds nothing when the event has none", () => {
    expect(withEventTags("Hi.", "linkedin", { hashtag: null, socialHandles: " " })).toBe("Hi.");
  });

  it("leaves out whole tags that do not fit on X", () => {
    const out = withEventTags("a".repeat(240), "x", { hashtag: "#short", socialHandles: `@${"b".repeat(60)}` });
    expect(out).toBe(`${"a".repeat(240)} #short`);
  });
});

describe("ready captions", () => {
  const cases = SUPPORTED_LANGUAGES.flatMap(({ code }) => TOPICS.flatMap((topic) => ([0, 1] as const).map((variant) => [code, topic, variant] as const)));

  it.each(cases)("%s %s %i passes the same checks as Sarvam's", (languageCode, topic, variant) => {
    const captions = readyPosts({ eventName: event.name, languageCode, topic }, variant);
    for (const platform of PLATFORMS) {
      const { english, native } = captions[platform];
      expect(captionProblem(platform, english, "en", post({ topic }))).toBeNull();
      expect(captionProblem(platform, native, languageCode, post({ topic, languageCode }))).toBeNull();
    }
    expect(new Set(PLATFORMS.flatMap((platform) => [captions[platform].english, captions[platform].native])).size).toBe(8);
  });

  it("fits every limit with the longest event name and line", () => {
    const longest = { eventName: "N".repeat(120), topic: "built" as const, line: "word ".repeat(40).trim() };
    for (const { code } of SUPPORTED_LANGUAGES) {
      for (const variant of [0, 1] as const) {
        const captions = readyPosts({ ...longest, languageCode: code }, variant);
        for (const { english, native } of Object.values(captions)) expect(Math.max(english.length, native.length)).toBeLessThan(700);
        for (const body of [captions.x.english, captions.x.native]) {
          expect(lengthOnX(withEventTags(body, "x", { hashtag: "h".repeat(80), socialHandles: "@s" }))).toBeLessThanOrEqual(X_LIMIT);
        }
      }
    }
  });

  it("uses the person's line only in the language it was written in", () => {
    const captions = readyPosts({ eventName: event.name, languageCode: "ta-IN", topic: "built", line: "I made a bus app" }, 0);
    expect(captions.linkedin.english).toContain("I made a bus app.");
    expect(captions.linkedin.native).not.toContain("bus app");
  });

  it("puts an event name with a dollar sign in as it is", () => {
    expect(readyPosts({ eventName: "Cash $& Fest", languageCode: "hi-IN", topic: "won" }, 0).x.english).toContain("I won at Cash $& Fest!");
  });
});

describe("what counts as a problem", () => {
  const en = (body: string, extra: Partial<PostRequest> = {}, platform: Platform = "linkedin") => captionProblem(platform, body, "en", post(extra));

  it.each([
    ["", "empty"],
    ["I am going.", "no event name"],
    ["See www.site.com at Sangam Tech Fest.", "link, tag or placeholder"],
    ["Sangam Tech Fest with {name}.", "link, tag or placeholder"],
    ["Sangam Tech Fest #fun", "link, tag or placeholder"],
    ["Sangam Tech Fest has 500 people.", "new number"],
    ["I am at Sangam Tech Fest today.", "made-up time or place"],
    ["I won a prize at Sangam Tech Fest.", "made-up prize"],
    ["நான் Sangam Tech Fest போறேன்.", "wrong script"],
    [`Sangam Tech Fest ${"so ".repeat(60)}good.`, "too long"],
  ])("%s", (body, problem) => expect(en(body)).toBe(problem));

  it("allows a number, a day and a prize the person gave", () => {
    expect(en("I won 2 prizes today at Sangam Tech Fest.", { line: "won 2 prizes today" })).toBeNull();
    expect(captionProblem("x", "Sangam Tech Fest में 12 लोग", "hi-IN", post({ line: "१२ लोग", languageCode: "hi-IN" }))).toBeNull();
  });

  it("checks what people see before 'more' on Instagram", () => {
    const opening = `Sangam Tech Fest ${"a".repeat(120)}.`;
    expect(en(opening, {}, "instagram")).toBe("too long");
    expect(firstSentence("आइए मिलें। फिर बात करें।")).toBe("आइए मिलें।");
  });

  it.each([
    ["hi-IN", "मैं Sangam Tech Fest में बोल रहा हूँ।", "Sangam Tech Fest में मेरा सेशन है।"],
    ["hi-IN", "मैं Sangam Tech Fest में बोलूँगी।", "Sangam Tech Fest में मिलते हैं।"],
    ["mr-IN", "मी Sangam Tech Fest मध्ये बोलतोय.", "मी Sangam Tech Fest मध्ये बोलणार आहे."],
    ["gu-IN", "હું Sangam Tech Fest માં જઈ રહ્યો છું.", "Sangam Tech Fest માં મળીએ."],
    ["pa-IN", "ਮੈਂ Sangam Tech Fest ਵਿੱਚ ਜਾ ਰਹੀ ਹਾਂ।", "Sangam Tech Fest ਵਿੱਚ ਮਿਲਦੇ ਹਾਂ।"],
  ] as const)("%s does not guess if the writer is a man or a woman", (languageCode, shows, neutral) => {
    expect(captionProblem("x", shows, languageCode, post({ languageCode }))).toBe("shows gender");
    expect(captionProblem("x", neutral, languageCode, post({ languageCode }))).toBeNull();
  });

  it("knows each script", () => {
    expect(isWrittenIn("ਸਤ ਸ੍ਰੀ ਅਕਾਲ", "pa-IN")).toBe(true);
    expect(isWrittenIn("ਸਤ ਸ੍ਰੀ ਅਕਾਲ", "hi-IN")).toBe(false);
    expect(isWrittenIn("123", "en")).toBe(false);
  });

  it("takes links and tags out of the line", () => {
    expect(cleanLine("see https://x.co/a #now @me  {event} ok")).toBe("see now me event ok");
    expect(cleanLine("  ")).toBeUndefined();
  });
});

describe("writing with Sarvam", () => {
  it("returns Sarvam's captions with the event's name and tags", async () => {
    sarvam({});
    const { captions, source } = await writePostCaptions(post());
    expect(source).toBe("sarvam");
    expect(captions.x).toEqual({
      english: "I am going to Sangam Tech Fest. #SangamTechFest @sangam",
      native: "நான் Sangam Tech Fest போறேன். #SangamTechFest @sangam",
    });
    expect(sent).toHaveLength(4);
  });

  it("sends the topic and the line, never the event's name", async () => {
    sarvam({});
    await writePostCaptions(post({ line: "I like robots" }));
    expect(JSON.stringify(sent)).toContain("I like robots");
    expect(JSON.stringify(sent)).not.toContain("Sangam");
  });

  it("asks again only for the captions that failed", async () => {
    sarvam({ english: { ...ENGLISH, x: "I won first prize at {event}." } }, {});
    const { captions } = await writePostCaptions(post());
    expect(captions.x.english).toContain("I am going to Sangam Tech Fest.");
    const second = sent[4].body as { response_format: { json_schema: { schema: { required: string[] } } } };
    expect(second.response_format.json_schema.schema.required).toEqual(["x"]);
    expect(sent).toHaveLength(8);
  });

  it("uses a ready caption when the fact check keeps failing", async () => {
    sarvam({ madeUp: { instagram: 0.9 } });
    const { captions, source } = await writePostCaptions(post());
    expect(source).toBe("sarvam");
    expect(captions.instagram.english).toMatch(/^I'm going to Sangam Tech Fest!/);
    expect(captions.whatsapp.english).toContain("Hey, ");
  });

  it("checks the native caption against the English one", async () => {
    sarvam({});
    await writePostCaptions(post());
    const states = sent.filter(({ path }) => path === "/v2/systemone").map(({ body }) => String(body.state));
    expect(states[0]).toContain("News: I am going to {event}.");
    expect(states[1]).toContain("x translation: நான் {event} போறேன்.");
  });

  it("shows only the examples that fit the topic", async () => {
    sarvam({});
    await writePostCaptions(post({ languageCode: "pa-IN", topic: "going" }));
    const native = JSON.stringify(sent.find(({ body }) => JSON.stringify(body).includes("Rewrite each"))!.body);
    expect(native).toContain("ਮਿਲਦੇ ਹਾਂ");
    expect(native).not.toMatch(/ਸੈਸ਼ਨ|ਜਿੱਤ/);
  });

  it("does not use two captions that are the same", async () => {
    sarvam({ english: { ...ENGLISH, x: ENGLISH.whatsapp } });
    const { captions } = await writePostCaptions(post());
    expect(captions.x.english).not.toContain("Hey, ");
  });

  it.each(["chat", "prism"] as const)("gives ready captions when %s is down", async (fail) => {
    sarvam({ fail });
    const { captions, source } = await writePostCaptions(post());
    expect(source).toBe("ready");
    for (const platform of PLATFORMS) expect(captions[platform].native).toContain("Sangam Tech Fest");
  });

  it("does not try again after a slow failure", async () => {
    let clock = 0;
    vi.spyOn(Date, "now").mockImplementation(() => (clock += 6_000));
    sarvam({ fail: "chat" });
    await writePostCaptions(post());
    expect(sent.length).toBeLessThanOrEqual(1);
  });

  it("does not log what the person typed", async () => {
    sarvam({ english: { ...ENGLISH, x: "secret words" } });
    await writePostCaptions(post({ line: "secret words" }));
    const logged = JSON.stringify([vi.mocked(console.warn).mock.calls, vi.mocked(console.error).mock.calls]);
    expect(logged).not.toContain("secret");
  });
});

describe("POST /api/post-captions", () => {
  it("answers with four captions", async () => {
    sarvam({});
    const response = await call({ ...good, line: "x".repeat(200) });
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    const body = await response.json();
    expect(Object.keys(body.captions)).toEqual([...PLATFORMS]);
    expect(JSON.stringify(body)).not.toMatch(/verify|http|11111111/);
  });

  it.each([
    ["no JSON", "nope"],
    ["a bad event", { ...good, eventId: "1" }],
    ["an unknown language", { ...good, languageCode: "fr-FR" }],
    ["an unknown topic", { ...good, topic: "lost" }],
    ["a long line", { ...good, line: "x".repeat(201) }],
  ])("refuses %s", async (_, body) => expect((await call(body)).status).toBe(400));

  it("says when there is no such event", async () => {
    loadPublicEvent.mockResolvedValue(null);
    expect((await call(good)).status).toBe(404);
  });

  it("says when the event can't be loaded", async () => {
    loadPublicEvent.mockRejectedValue(new Error("db"));
    expect((await call(good)).status).toBe(503);
  });

  it("works without a Sarvam key", async () => {
    vi.stubEnv("SARVAM_API_KEY", "");
    vi.stubGlobal("fetch", () => { throw new Error("no calls expected"); });
    const response = await call(good);
    expect(response.status).toBe(200);
    expect((await response.json()).source).toBe("ready");
  });

  it("stops calling Sarvam in a busy minute, then limits the visitor", async () => {
    sarvam({});
    const sources: string[] = [];
    for (let i = 0; i < 40; i++) sources.push((await (await call(good)).json()).source);
    expect(sources.slice(0, 12)).toEqual(Array(12).fill("sarvam"));
    expect(new Set(sources.slice(12))).toEqual(new Set(["ready"]));
    const response = await call(good);
    expect(response.status).toBe(429);
    expect(Number(response.headers.get("Retry-After"))).toBeGreaterThan(0);
  });
});
