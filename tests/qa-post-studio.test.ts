import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as listenRoute } from "@/app/api/post/listen/route";
import robots from "@/app/robots";
import { write, type About } from "@/components/post/api";
import { ChooseStep } from "@/components/post/ChooseStep";
import { newDesign, switchTemplate } from "@/components/post/design";
import { applyChange, firstDraft, ownEvent } from "@/components/post/made";
import { QuestionStep } from "@/components/post/QuestionStep";
import { TypeBox } from "@/components/post/TalkStep";
import { resetRateLimits } from "@/lib/intake/guards";
import { nearestInStory, ownSpelling } from "@/lib/post/names";
import type { PostText } from "@/lib/post/posts";
import { understand, writePost } from "@/lib/post/writer";

afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

const post: PostText = { headline: "Now Dadi can hear it.", detail: "An app that reads prescriptions", linkedin: "We built it.\n\nFor Dadi.", whatsapp: "We built it!", x: "Built for Dadi.", instagram: "For Dadi." };
const MARATHI = "नमस्कार, माझं नाव ज्योत्स्ना देशमुख. मी संगम Institute of Technology-मध्ये शिकते आणि मी या fest-ला volunteer म्हणून येतेय.";
const JYOTSNA = { name: "Jyotsna Deshmukh", nameHeard: "ज्योत्स्ना देशमुख", question: "काय अवघड होतं?" };

const deps = (reply: unknown) => ({
  take: vi.fn(), giveBack: vi.fn(),
  chatComplete: vi.fn(async (_request: { messages: { role: string; content: string }[] }) => { void _request; return JSON.stringify(reply); }),
  transliterateName: vi.fn(async () => "x"),
});

describe("the event", () => {
  const eventOf = async (story: string, language: "hi-IN" | "mr-IN", event: string, eventHeard?: string) =>
    (await understand(story, language, deps({ ...JYOTSNA, event, eventHeard }))).event;

  it("is left empty when nobody said it", async () => {
    expect(await eventOf(MARATHI, "mr-IN", "Sangam Hackathon", "Sangam Hackathon")).toBe("");
    expect(await eventOf(MARATHI, "mr-IN", "Sangam Hackathon")).toBe("");
    // Part of the college's name is in the story, but that is not an event.
    expect(await eventOf(MARATHI, "mr-IN", "Sangam Hackathon", "संगम")).toBe("");
    expect(await eventOf(MARATHI, "mr-IN", "Sangam Hackathon", "संगम Institute of Technology")).toBe("");
    // The college itself is in the story, and it is still not the event.
    expect(await eventOf(MARATHI, "mr-IN", "Sangam Institute of Technology", "संगम Institute of Technology")).toBe("");
    expect(await eventOf("I study at Gomti University and built an app.", "hi-IN", "Gomti University", "Gomti University")).toBe("");
    expect(await eventOf("We won at the Gomti College Tech Fest.", "hi-IN", "Gomti College Tech Fest", "Gomti College Tech Fest")).toBe("Gomti College Tech Fest");
  });

  it("is kept when the story has it, in either script", async () => {
    expect(await eventOf("हमने संगम टेक फेस्ट में एक ऐप बनाया।", "hi-IN", "Sangam Tech Fest", "संगम टेक फेस्ट")).toBe("Sangam Tech Fest");
    expect(await eventOf("आम्ही संगम टेक फेस्टमध्ये ऐप बनवलं.", "mr-IN", "Sangam Tech Fest", "संगम टेक फेस्ट")).toBe("Sangam Tech Fest");
    expect(await eventOf("sangam tech fest mein humne ek app banaya", "hi-IN", "Sangam Tech Fest", "Sangam Tech Fest")).toBe("Sangam Tech Fest");
    expect(await eventOf("Sangam Tech Fest mein humne ek app banaya", "hi-IN", "Sangam Tech Fest")).toBe("Sangam Tech Fest");
  });

  const said = (event: string) => eventOf(`We were at the ${event} last week.`, "hi-IN", event, event);

  it("is kept when a college holds it", async () => {
    for (const event of ["Delhi University Convocation", "Loyola College Symposium", "University Ideathon", "School Science Exhibition", "Gomti College Seminar", "Gomti University Sports Meet", "Gomti College Annual Day"]) expect(await said(event)).toBe(event);
    // People join the words.
    for (const event of ["Gomti College Techfest", "Gomti College Hackathon", "Gomti University HackNight", "Gomti College Codeutsav", "Gomti Institute TechMeet", "Gomti Institute Techmeet", "Gomti College DevCon"]) expect(await said(event)).toBe(event);
  });

  it("is not a college that has a short event word inside its name", async () => {
    for (const college of ["Jamia Millia University", "Dayananda Sagar College", "Bal Thackeray University", "Gurmeet Singh College", "Pamela College", "Deccan Institute"]) expect(await said(college)).toBe("");
  });

  it("has no example that a real story could repeat", async () => {
    const seen = deps({});
    await understand(MARATHI, "mr-IN", seen);
    expect(seen.chatComplete.mock.calls[0][0].messages[0].content).not.toMatch(/संगम|Sangam/);
  });
});

describe("the person's own name", () => {
  it("is kept as they said it, when the story has it in their script", async () => {
    expect((await understand(MARATHI, "mr-IN", deps(JYOTSNA))).nameNative).toBe("ज्योत्स्ना देशमुख");
    expect((await understand(MARATHI, "mr-IN", deps({ ...JYOTSNA, nameHeard: "ज्योतस्ना देशमुख" }))).nameNative).toBe("");
    expect(await understand(MARATHI, "mr-IN", deps({ ...JYOTSNA, name: null }))).toMatchObject({ name: "ज्योत्स्ना देशमुख", nameNative: "ज्योत्स्ना देशमुख" });
    expect((await understand("My name is Jyotsna Deshmukh.", "mr-IN", deps({ ...JYOTSNA, nameHeard: "Jyotsna Deshmukh" }))).nameNative).toBe("");
  });

  describe("in the route", () => {
    const converted = vi.fn();
    const listen = async (story: string, reply: object, fromEnglish = "ज्योतस्ना देशमुख") => {
      vi.stubGlobal("fetch", vi.fn(async (url: string | URL, init?: RequestInit) => {
        if (!String(url).includes("transliterate")) return Response.json({ choices: [{ message: { content: JSON.stringify(reply) } }] });
        converted();
        // Back from English a name comes out a little wrong, which is why the route must not do that.
        return Response.json({ transliterated_text: String(init?.body).includes("ज्यो") ? "jyotsna deshmukh" : fromEnglish });
      }));
      const form = new FormData();
      for (const [key, value] of Object.entries({ text: story, languageCode: "mr-IN", ask: "1" })) form.append(key, value);
      const body = await new Response(form).blob();
      const answer = await listenRoute(new Request("https://x.test/api/post/listen", { method: "POST", body, headers: { "content-type": body.type, "content-length": String(body.size) } }));
      return (await answer.json()) as Record<string, unknown>;
    };
    beforeEach(() => { resetRateLimits(); converted.mockClear(); vi.stubEnv("SARVAM_API_KEY", "test"); });

    it("is not converted back from English", async () => {
      expect(await listen(MARATHI, JYOTSNA)).toMatchObject({ name: "Jyotsna Deshmukh", nameNative: "ज्योत्स्ना देशमुख", event: "" });
      expect(converted).not.toHaveBeenCalled();
    });

    it("gets its English letters from what they said, when the model gave none", async () => {
      expect(await listen(MARATHI, { ...JYOTSNA, name: "ज्योत्स्ना देशमुख" })).toMatchObject({ name: "Jyotsna Deshmukh", nameNative: "ज्योत्स्ना देशमुख" });
    });

    it("is taken from the story when the model copied nothing", async () => {
      expect(await listen(MARATHI, { ...JYOTSNA, nameHeard: null })).toMatchObject({ name: "Jyotsna Deshmukh", nameNative: "ज्योत्स्ना देशमुख" });
    });

    it("is converted when they wrote it in English letters", async () => {
      expect(await listen("My name is Jyotsna Deshmukh.", { ...JYOTSNA, nameHeard: "Jyotsna Deshmukh" })).toMatchObject({ name: "Jyotsna Deshmukh", nameNative: "ज्योतस्ना देशमुख" });
    });

    it("is left alone when they wrote it in English letters inside their own language", async () => {
      // "मेरा" (my) is one letter from "मीरा", and the friend's name is one letter from theirs.
      expect(await listen("मेरा नाम Meera है और मैंने एक ऐप बनाया।", { ...JYOTSNA, name: "Meera", nameHeard: "Meera" }, "मीरा")).toMatchObject({ name: "Meera", nameNative: "मीरा" });
      expect(await listen("मेरी दोस्त सीता मेरे साथ थी। मेरा नाम Geeta है।", { ...JYOTSNA, name: "Geeta", nameHeard: "Geeta" }, "गीता")).toMatchObject({ name: "Geeta", nameNative: "गीता" });
    });

    it("does not pick up the ending that the story joins to it", async () => {
      const story = "मी ज्योत्स्ना देशमुखने एक ऐप बनवलं.";
      expect(await listen(story, JYOTSNA)).toMatchObject({ nameNative: "ज्योत्स्ना देशमुख" });
      expect(await listen(story, { ...JYOTSNA, nameHeard: null }, "ज्योत्स्ना देशमुख")).toMatchObject({ nameNative: "ज्योत्स्ना देशमुख" });
      expect(await listen("నేను ప్రియాంక రెడ్డిని, ఒక యాప్ చేశాను.", { ...JYOTSNA, name: "Priyanka Reddy", nameHeard: null }, "ప్రియాంక రెడ్డి")).toMatchObject({ nameNative: "ప్రియాంక రెడ్డి" });
    });

    it("keeps every word of it when the story spaces it another way", async () => {
      expect(await listen("मेरा नाम जय प्रकाश शर्मा है", { ...JYOTSNA, name: "Jaiprakash Sharma", nameHeard: null }, "जयप्रकाश शर्मा")).toMatchObject({ name: "Jaiprakash Sharma", nameNative: "जय प्रकाश शर्मा" });
    });
  });

  it("is found in the story from a spelling that is a little off", () => {
    expect(nearestInStory(MARATHI, "ज्योतस्ना देशमुख")).toBe("ज्योत्स्ना देशमुख");
    expect(nearestInStory("என் பெயர் கார்த்திக் ராஜா. நான் காவேரி ஹேக்கத்தானில் வந்தேன்.", "கார்திக் ராஜா")).toBe("கார்த்திக் ராஜா");
    // Nothing close: another person's name is not theirs.
    expect(nearestInStory("मेरी दोस्त फ़ातिमा ने सेंसर बनाया।", "अनुराधा त्रिपाठी")).toBeNull();
    expect(nearestInStory("My name is Jyotsna.", "ज्योत्स्ना")).toBeNull();
    expect(nearestInStory(MARATHI, "")).toBeNull();
  });

  it("is never changed from a right one to a wrong one", () => {
    // A short name is one letter from many other words.
    expect(nearestInStory("मेरा नाम Meera है और मैंने एक ऐप बनाया।", "मीरा")).toBeNull();
    expect(nearestInStory("मेरी दोस्त सीता मेरे साथ थी। मेरा नाम Geeta है।", "गीता")).toBeNull();
    // The story joins an ending to the name. The name itself was right.
    expect(nearestInStory("मी ज्योत्स्ना देशमुखने एक ऐप बनवलं.", "ज्योत्स्ना देशमुख")).toBeNull();
    expect(nearestInStory("నేను ప్రియాంక రెడ్డిని, ఒక యాప్ చేశాను.", "ప్రియాంక రెడ్డి")).toBeNull();
    expect(nearestInStory("என் பெயர் கவிதாவும் இல்லை.", "கவிதா")).toBeNull();
    // A letter off and an ending of one letter: still not the name alone.
    expect(nearestInStory("এটা অনুরাধা ত্রিপাঠীর অ্যাপ।", "অনুরাধা ত্রিপাঠি")).toBeNull();
    // Already in the story as it is.
    expect(nearestInStory("मेरा नाम मीरा है, मेरा घर पुणे में है।", "मीरा")).toBeNull();
    expect(nearestInStory(MARATHI, "ज्योत्स्ना देशमुख")).toBeNull();
    // Two people as near as each other: we cannot tell whose name it is.
    expect(nearestInStory("सुनीता और सुमीता दोनों आई थीं।", "सुचीता")).toBeNull();
  });

  it("keeps every word when the story spaces it another way", () => {
    expect(nearestInStory("मेरा नाम जय प्रकाश शर्मा है", "जयप्रकाश शर्मा")).toBe("जय प्रकाश शर्मा");
    expect(nearestInStory("मेरा नाम जयप्रकाश शर्मा है", "जय प्रकाश शर्मा")).toBe("जयप्रकाश शर्मा");
    expect(nearestInStory("मेरा नाम जय प्रकाश शर्मा है", "जयप्रकास शर्मा")).toBe("जय प्रकाश शर्मा");
  });

  it("is a spelling to keep only when the story has it", () => {
    expect(ownSpelling("We built an app for Dadi.", "Qa Tester", "क्यूए टेस्टर")).toEqual([]);
    expect(ownSpelling("I am qa tester and we built an app.", "Qa Tester", "")).toEqual(["Qa Tester"]);
    expect(ownSpelling(MARATHI, "Jyotsna Deshmukh", "ज्योत्स्ना देशमुख")).toEqual(["Jyotsna Deshmukh"]);
    expect(ownSpelling(MARATHI, "ज्योत्स्ना देशमुख", "ज्योत्स्ना देशमुख")).toEqual([]);
  });

  it("stays \"I\" for the writer, also when it is in the list", async () => {
    const seen = deps({ ...post, lines: [{ line: 1, kind: "same" }] });
    await writePost({ angle: "story", voice: "english", languageCode: "hi-IN", event: "", said: ["I am Qa Tester."], names: ["Qa Tester"] }, seen);
    expect(seen.chatComplete.mock.calls[0][0].messages[1].content).toMatch(/exactly those letters.*writer's own name.*"I"/);
  });
});

describe("a post Sarvam could not write", () => {
  const about: About = { languageCode: "hi-IN", event: "", said: ["We built it."] };
  const never = new AbortController().signal;
  const refuse = (status: number, code: string) => Response.json({ error: "No.", code }, { status });

  it("is asked for once more, and only once", async () => {
    const fetched = vi.fn().mockResolvedValueOnce(refuse(502, "NO_POST")).mockResolvedValueOnce(Response.json({ post }));
    vi.stubGlobal("fetch", fetched);
    expect(await write(about, "story", "english", never)).toEqual(post);
    fetched.mockReset().mockImplementation(async () => refuse(502, "NO_POST"));
    await expect(write(about, "story", "english", never)).rejects.toMatchObject({ code: "NO_POST" });
    expect(fetched).toHaveBeenCalledTimes(2);
  });

  it("is not asked for again when Sarvam is busy or the phone is offline", async () => {
    for (const answer of [async () => refuse(429, "RATE_LIMITED"), async () => refuse(503, "SARVAM_BUSY"), async () => { throw new TypeError("offline"); }]) {
      const fetched = vi.fn(answer);
      vi.stubGlobal("fetch", fetched);
      await expect(write(about, "story", "english", never)).rejects.toThrow();
      expect(fetched).toHaveBeenCalledTimes(1);
    }
  });
});

describe("the steps", () => {
  const nothing = () => undefined;

  it("show what was typed before the person went to talk and came back", () => {
    const html = renderToStaticMarkup(h(TypeBox, { id: "t", label: "Answer", busy: false, button: "Next", text: "We built an app", onText: nothing, onSend: nothing }));
    expect(html).toContain("We built an app</textarea>");
    expect(html).not.toContain("disabled=");
  });

  it("say what to do when the story is empty", () => {
    const step = (said: string) => renderToStaticMarkup(h(QuestionStep, {
      said, question: "", language: "hi-IN", busy: false, problem: null, speaking: false, names: [], name: "", eventName: "",
      onSaid: nothing, onFixName: nothing, onName: nothing, onEventName: nothing, onProblem: nothing, onTap: nothing, onAnswer: nothing,
    }));
    expect(step("  ")).toContain("Write what happened first");
    expect(step("We built an app")).not.toContain("Write what happened first");
  });

  it("give a caption in an Indian script taller lines", () => {
    const cards = (voice: "native" | "english") => renderToStaticMarkup(h(ChooseStep, {
      drafts: { [`${voice}:story`]: firstDraft(post, "story", false) }, voice, language: "hi-IN",
      factsFor: ({ text }) => ({ event: ownEvent("Fest"), holder: { languageCode: "hi-IN", fullNameEn: "Asha", fullNameNative: "आशा", fields: {} }, headline: text.headline, detail: text.detail, site: "x.example/post" }),
      onVoice: nothing, onRetry: nothing, onPick: nothing,
    }));
    expect(cards("native")).toMatch(/line-clamp-3[^"]*leading-relaxed/);
    expect(cards("english")).toMatch(/line-clamp-3[^"]*leading-snug/);
  });
});

describe("another design", () => {
  it("keeps the colour the person asked for", () => {
    const blue = applyChange({ text: post, design: newDesign("story") }, { post: null, background: "#1d4ed8", design: null });
    expect(applyChange(blue, { post: null, background: null, design: "burst" }).design).toMatchObject({ template: "burst", background: "#1d4ed8" });
    expect(applyChange(blue, { post: null, background: "#b91c1c", design: "note" }).design.background).toBe("#b91c1c");
    // Nobody chose a colour, so the new template brings its own.
    expect(switchTemplate(newDesign("story"), "burst").background).toBeNull();
  });
});

it("lets search engines read the site", () => {
  expect(robots().rules).toEqual({ userAgent: "*", allow: "/" });
});
