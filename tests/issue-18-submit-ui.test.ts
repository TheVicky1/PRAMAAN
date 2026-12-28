import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ConsentStep } from "@/components/agnipariksha/submit/ConsentStep";
import {
  EMPTY_ANSWER, MAX_AGE_MS, REVIEW_STEP, answerProblem, isFresh, losesAnswers, toParts, withLanguage, type Draft,
} from "@/components/agnipariksha/submit/draft";
import { finishDraft, isFinished, loadDraft, saveDraft } from "@/components/agnipariksha/submit/draft-store";
import { ItemStep } from "@/components/agnipariksha/submit/ItemStep";
import { ReviewStep } from "@/components/agnipariksha/submit/ReviewStep";
import { action, itemLabel, sentenceFor } from "@/components/agnipariksha/submit/sentences";
import { SLOTS } from "@/lib/agnipariksha/items";
import { containsName } from "@/lib/agnipariksha/match";
import { isEntirelyInScript } from "@/lib/intake/doc-fields";
import { SUPPORTED_LANGUAGES } from "@/types/pramaan";

const audio = new File(["sound"], "recording.webm", { type: "audio/webm" });
const NAME = { expectedEn: "Karthik Rao", expectedNative: "கார்த்திக் ராவ்", audio };
const draft: Draft = {
  key: "k", language: "ta-IN", agreed: true, consentPublishName: false, consentPublishAudio: false,
  answers: { full_name: NAME }, step: REVIEW_STEP, savedAt: 0,
};
const noop = () => undefined;

describe("what people read aloud", () => {
  it.each(SUPPORTED_LANGUAGES.map(({ code, nativeName }) => [code, nativeName] as const))("%s keeps the name as typed, in its own script", (code, name) => {
    for (const slot of SLOTS) {
      expect(isEntirelyInScript(itemLabel(slot, code), code)).toBe(true);
      expect(containsName(sentenceFor(slot, name, code), name)).toBe(true);
    }
    expect(new Set(SLOTS.map((slot) => itemLabel(slot, code))).size).toBe(SLOTS.length);
    for (const id of ["start", "sayThis", "next", "send"] as const) {
      expect(isEntirelyInScript(action(id, code).native, code)).toBe(true);
    }
  });
});

describe("the draft", () => {
  it("needs both spellings and a recording", () => {
    expect(answerProblem(NAME, "ta-IN")).toBeNull();
    expect(answerProblem({ ...NAME, audio: null }, "ta-IN")).toMatch(/Record/);
    expect(answerProblem({ ...NAME, expectedNative: "" }, "ta-IN")).toMatch(/Tamil/);
  });

  it("keeps only the English spelling when the language changes", () => {
    expect(losesAnswers(draft, "ta-IN")).toBe(false);
    expect(losesAnswers(draft, "hi-IN")).toBe(true);
    expect(withLanguage(draft, "hi-IN").answers.full_name).toEqual({ ...EMPTY_ANSWER, expectedEn: "Karthik Rao" });
    expect(withLanguage(draft, "ta-IN")).toBe(draft);
  });

  it("sends only the items that were filled in", () => {
    const parts = toParts({ ...draft, answers: { ...draft.answers, surname: EMPTY_ANSWER } });
    expect(Object.keys(parts)).toEqual(["answers", "audio_full_name"]);
    expect(JSON.parse(parts.answers as string).items).toEqual([{ slot: "full_name", expectedEn: NAME.expectedEn, expectedNative: NAME.expectedNative }]);
  });

  it("is forgotten after a day", () => {
    expect(isFresh(draft, MAX_AGE_MS - 1)).toBe(true);
    expect(isFresh(draft, MAX_AGE_MS)).toBe(false);
  });

  it("does not break the page where the phone blocks storage", async () => {
    // Node has no IndexedDB, just like a browser that refuses it.
    await expect(saveDraft(draft)).resolves.toBeNull();
    await expect(loadDraft()).resolves.toBeNull();
    await expect(finishDraft("k")).resolves.toBeNull();
    await expect(isFinished("k")).resolves.toBe(false);
  });
});

describe("the screens", () => {
  it("starts with every box empty and only taking part required", () => {
    const html = renderToStaticMarkup(h(ConsentStep, {
      start: { agreed: false, consentPublishName: false, consentPublishAudio: false, language: null }, losesAnswers: () => false, onStart: noop,
    }));
    const boxes = html.match(/<input type="checkbox"[^>]*>/g)!;
    expect(boxes).toHaveLength(3);
    expect(boxes.filter((box) => box.includes("checked"))).toHaveLength(0);
    expect(boxes.filter((box) => box.includes("required"))).toHaveLength(1);
    // Locked until the page's code runs, or Start would reload it.
    expect(html).toMatch(/^<form><fieldset disabled=""/);
  });

  const item = (index: number, answer = EMPTY_ANSWER) =>
    renderToStaticMarkup(h(ItemStep, { index, language: "ta-IN", answer, onChange: noop, onNext: noop, onSkip: noop, onBack: noop }));

  it("lets people skip everything except their full name", () => {
    expect(item(0)).not.toContain("Skip");
    expect(item(1)).toContain("Skip");
  });

  it("asks for the recording once both spellings are right", () => {
    expect(item(0)).not.toContain("Tap to speak");
    expect(item(0, { ...NAME, audio: null })).toContain(sentenceFor("full_name", NAME.expectedNative, "ta-IN"));
  });

  it("says that parents' names and addresses stay private", () => {
    for (const index of [3, 4, 9, 10, 11]) expect(item(index)).toContain("We never publish it.");
  });

  it("does not send an unfinished item", () => {
    const review = (answers: Draft["answers"]) => renderToStaticMarkup(h(ReviewStep, { draft: { ...draft, answers }, onOpen: noop, onSend: noop, onClear: noop }));
    expect(review(draft.answers)).not.toContain("disabled=\"\"");
    expect(review({ ...draft.answers, surname: { ...EMPTY_ANSWER, expectedEn: "Rao" } })).toContain("disabled=\"\"");
    expect(review({})).toContain("disabled=\"\"");
  });
});
