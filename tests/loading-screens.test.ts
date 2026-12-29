import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SendingNames } from "@/components/agnipariksha/submit/SendingNames";
import type { Draft } from "@/components/agnipariksha/submit/draft";
import { BadgePageOutline, EventsOutline, QueueOutline } from "@/components/app/Outlines";
import { QuestionStep } from "@/components/post/QuestionStep";
import { TalkStep } from "@/components/post/TalkStep";

const nothing = () => undefined;

describe("pages that are still loading", () => {
  it("tell screen readers what is coming, and hide the outline from them", () => {
    const pages: [string, string][] = [
      ["Opening your badge", renderToStaticMarkup(h(BadgePageOutline, { says: "Opening your badge" }))],
      ["Loading your events", renderToStaticMarkup(h(EventsOutline))],
      ["Loading badges", renderToStaticMarkup(h(QueueOutline))],
    ];
    for (const [says, html] of pages) {
      const [words, outline] = html.split('aria-hidden="true"');
      expect(words).toContain('role="status"');
      expect(words).toContain(says);
      expect(outline).toBeTruthy();
    }
  });

  it("use the event's colours when they are known", () => {
    expect(renderToStaticMarkup(h(BadgePageOutline, { says: "x", colours: { primaryColor: "#d41960", accentColor: "#ffffff" } }))).toContain("background:#d41960");
  });
});

describe("the post steps while Sarvam works", () => {
  const talk = (busy: boolean) => renderToStaticMarkup(h(TalkStep, {
    eventName: null, language: "hi-IN", onLanguage: null, site: "x", busy, problem: null, onProblem: nothing, onTap: nothing, onAnswer: nothing,
  }));
  const question = (busy: boolean) => renderToStaticMarkup(h(QuestionStep, {
    said: "We made an app.", question: "", language: "hi-IN", busy, problem: null, speaking: false, names: [], name: null, eventName: null,
    onSaid: nothing, onFixName: nothing, onName: nothing, onEventName: nothing, onProblem: nothing, onTap: nothing, onAnswer: nothing,
  }));

  it("say so in place of the microphone", () => {
    expect(talk(false)).not.toContain("Listening to what you said");
    expect(talk(true)).toContain("Listening to what you said");
    expect(question(false)).not.toContain("Getting your posts ready");
    expect(question(true)).toContain("Getting your posts ready");
    for (const html of [talk(true), question(true)]) expect(html).toContain('class="hidden"');
    for (const html of [talk(false), question(false)]) expect(html).not.toContain('class="hidden"');
  });
});

describe("the page while a volunteer's names are sent", () => {
  it("shows a name they gave, and not one they skipped", () => {
    const draft: Draft = {
      key: "k", language: "hi-IN", step: 12, savedAt: 0, agreed: true, consentPublishName: false, consentPublishAudio: false,
      answers: { full_name: { expectedEn: "", expectedNative: "", audio: null }, surname: { expectedEn: "Mishra", expectedNative: "मिश्रा", audio: null } },
    };
    const html = renderToStaticMarkup(h(SendingNames, { draft }));
    expect(html).toContain("Sending your names");
    expect(html).toContain("मिश्रा");
    expect(html).toContain("Your surname");
    expect(html).not.toContain("Your full name");
  });
});
