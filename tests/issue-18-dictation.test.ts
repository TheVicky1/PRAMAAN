import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { dictationClass, dictationTag, heardText, listen } from "@/components/agnipariksha/submit/dictation";

class FakeRecognition {
  static last: FakeRecognition;
  lang = "";
  onresult: ((event: unknown) => void) | null = null;
  onerror: ((event: { error: string }) => void) | null = null;
  onend: (() => void) | null = null;
  start = vi.fn();
  stop = vi.fn();
  abort = vi.fn();
  constructor() { FakeRecognition.last = this; }
  hear(transcript: string) { this.onresult?.({ results: [[{ transcript }]] }); }
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("webkitSpeechRecognition", FakeRecognition);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("voice typing", () => {
  it("is off where the browser has none", () => {
    expect(dictationClass()).toBe(FakeRecognition);
    vi.unstubAllGlobals();
    expect(dictationClass()).toBeUndefined();
  });

  it("uses the browser's tags for Odia and Punjabi", () => {
    expect(["en-IN", "hi-IN", "od-IN", "pa-IN"].map((code) => dictationTag(code as "en-IN"))).toEqual(["en-IN", "hi-IN", "or-IN", "pa-Guru-IN"]);
  });

  it("drops the full stop and refuses the wrong script", () => {
    expect(heardText(" हर्षिता गुप्ता। ", "hi-IN")).toEqual({ text: "हर्षिता गुप्ता" });
    expect(heardText("Harshita Gupta.", "en-IN")).toEqual({ text: "Harshita Gupta" });
    expect(heardText("Harshita", "hi-IN")).toEqual({ problem: expect.stringContaining("Devanagari") });
    expect(heardText(" . ", "en-IN")).toEqual({ problem: expect.stringContaining("didn't catch") });
  });

  it("gives back what it heard, once", () => {
    const done = vi.fn();
    listen("hi-IN", done);
    expect(FakeRecognition.last.lang).toBe("hi-IN");
    FakeRecognition.last.hear("हर्षिता");
    expect(done).not.toHaveBeenCalled();
    FakeRecognition.last.onend?.();
    FakeRecognition.last.onend?.();
    vi.runAllTimers();
    expect(done.mock.calls).toEqual([[{ text: "हर्षिता" }]]);
  });

  it.each([["not-allowed", /blocked/], ["language-not-supported", /can't write this language/], ["no-speech", /didn't catch/], ["network", /isn't working/]])("explains %s", (error, message) => {
    const done = vi.fn();
    listen("od-IN", done);
    FakeRecognition.last.onerror?.({ error });
    FakeRecognition.last.onend?.();
    expect(done).toHaveBeenCalledWith({ problem: expect.stringMatching(message) });
  });

  it("stops by itself, even if the browser never answers", () => {
    const done = vi.fn();
    listen("hi-IN", done);
    vi.advanceTimersByTime(10_000);
    expect(FakeRecognition.last.stop).toHaveBeenCalledOnce();
    vi.advanceTimersByTime(3_000);
    expect(done).toHaveBeenCalledOnce();
    expect(FakeRecognition.last.abort).toHaveBeenCalledOnce();
  });

  it("says nothing after being cancelled", () => {
    const done = vi.fn();
    listen("hi-IN", done).cancel();
    FakeRecognition.last.hear("हर्षिता");
    FakeRecognition.last.onend?.();
    vi.runAllTimers();
    expect(done).not.toHaveBeenCalled();
  });
});
