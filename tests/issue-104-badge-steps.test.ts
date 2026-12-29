import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { StepBar } from "@/components/app/StepBar";
import { LanguageStep } from "@/components/participate/LanguageStep";
import { SpeakStep } from "@/components/participate/SpeakStep";
import type { PublicEvent } from "@/lib/events/public-event";

const nothing = () => {};
const steps = ["Language", "Speak", "Check", "Sent"];

describe("the steps of making a badge", () => {
  it("marks one step as the current one and says which are done", () => {
    const bar = renderToStaticMarkup(createElement(StepBar, { steps, at: 2, back: { label: "Speak", onBack: nothing } }));
    expect(bar.match(/aria-current="step"/g)).toHaveLength(1);
    expect(bar).toMatch(/aria-current="step"[^>]*>.*Check/);
    expect(bar.match(/, done/g)).toHaveLength(2);
  });

  it("goes back a step with a button, and leaves the page with a link", () => {
    const inside = renderToStaticMarkup(createElement(StepBar, { steps, at: 1, back: { label: "Language", onBack: nothing } }));
    expect(inside).toMatch(/<button type="button".*Back to <\/span>Language/);
    const first = renderToStaticMarkup(createElement(StepBar, { steps, at: 0, back: { label: "Sangam", href: "/event/1" } }));
    expect(first).toMatch(/<a [^>]*href="\/event\/1".*Back to <\/span>Sangam/);
  });

  it("shows the language they had when they come back to choose again", () => {
    const page = renderToStaticMarkup(createElement(LanguageStep, { eventName: "Sangam", chosen: "ta-IN", onChoose: nothing }));
    expect(page.match(/aria-current="true"/g)).toHaveLength(1);
    expect(page).toMatch(/aria-current="true"[^>]*>.*?Tamil/);
  });

  it("offers the badge they already have only to someone who came back to speak", () => {
    const event = { name: "Sangam", themeConfig: { fields: ["name", "college"] } } as unknown as PublicEvent;
    const speak = (onKeep: (() => void) | null) =>
      renderToStaticMarkup(createElement(SpeakStep, { eventName: event.name, details: ["college"], language: "hi-IN", onTap: nothing, onRecorded: nothing, onLetter: nothing, onKeep }));
    expect(speak(nothing)).toContain("Keep the badge I have");
    expect(speak(null)).not.toContain("Keep the badge I have");
  });
});
