import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { NewPost } from "@/components/post/NewPost";
import { QuestionStep } from "@/components/post/QuestionStep";
import { Studio } from "@/components/post/Studio";
import { TalkStep } from "@/components/post/TalkStep";
import { WhenStep } from "@/components/post/WhenStep";
import type { PublicEvent } from "@/lib/events/public-event";

const nothing = () => {};
const event: PublicEvent = {
  id: "11111111-1111-4111-8111-111111111111", name: "Vaigai Hack Night", logoUrl: null, hashtag: null, socialHandles: null, issuerName: "Meena",
  themeConfig: { primaryColor: "#0b6f67", accentColor: "#ffc72c", badgeStyle: "arch", fields: ["name"] },
};
const studio = (props: Partial<Parameters<typeof Studio>[0]>) => renderToStaticMarkup(h(Studio, { event: null, badge: null, origin: "https://pramaan.example", ...props }));

describe("the steps of the post studio", () => {
  it("starts on Talk, with a way out of the page", () => {
    const page = studio({});
    expect(page).toMatch(/aria-current="step"[^>]*>.*?Talk/);
    expect(page).toMatch(/href="\/app"[^>]*>.*?Back to <\/span>Start page/);
  });

  it("asks first if they have been there, and has no steps yet", () => {
    const page = studio({ event });
    expect(page).not.toContain('aria-label="Steps"');
    expect(page).toContain(`href="/event/${event.id}"`);
  });

  it("offers no New post before there is one to lose", () => {
    expect(studio({})).not.toContain("New post");
    expect(renderToStaticMarkup(h(NewPost, { onNew: nothing, className: "" }))).not.toContain("Delete it");
  });
});

describe("coming back to an earlier step", () => {
  const talk = (onKeep: (() => void) | null) => renderToStaticMarkup(h(TalkStep, { eventName: null, language: "hi-IN", onLanguage: null, site: "x", busy: false, problem: null, onProblem: nothing, onTap: nothing, onAnswer: nothing, onKeep }));
  const question = (onKeep: (() => void) | null) => renderToStaticMarkup(h(QuestionStep, {
    said: "We built an app", question: "", language: "hi-IN", busy: false, problem: null, speaking: false, names: [], name: null, eventName: null,
    onSaid: nothing, onFixName: nothing, onName: nothing, onEventName: nothing, onProblem: nothing, onTap: nothing, onAnswer: nothing, onKeep,
  }));
  const when = (onKeep: (() => void) | null) => renderToStaticMarkup(h(WhenStep, { eventName: "Vaigai", askName: false, name: "", busy: false, problem: null, onName: nothing, onGoing: nothing, onBeen: nothing, onKeep }));

  it.each([["talk", talk, "Keep what I said"], ["question", question, "Keep my posts"], ["when", when, "Keep the post I have"]] as const)("offers the way forward on %s only then", (_, step, words) => {
    expect(step(nothing)).toContain(words);
    expect(step(null)).not.toContain(words);
  });

  it("says that going on without an answer writes the posts again", () => {
    expect(question(nothing)).toContain("Write them again without this");
    expect(question(null)).toContain("Skip this");
  });
});
