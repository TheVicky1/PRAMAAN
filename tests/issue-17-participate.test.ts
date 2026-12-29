import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BadgePreview } from "@/components/organiser/BadgePreview";
import { CheckStep } from "@/components/participate/CheckStep";
import { afterCorrection, afterTyping, fromDocument, fromVoice, missingLabels, shownCard, type CardDraft, type Draft } from "@/components/participate/flow";
import { ParticipantFlow } from "@/components/participate/ParticipantFlow";
import { confirmCard, sendVoice } from "@/components/participate/participate-api";
import { phrase } from "@/components/participate/phrases";
import { MAX_RECORDING_MS, microphoneProblem, pickFormat, startRecording } from "@/components/participate/recorder";
import type { PublicEvent } from "@/lib/events/public-event";
import { isEntirelyInScript } from "@/lib/intake/doc-fields";
import { SUPPORTED_LANGUAGES, type VoiceIntakeResponse } from "@/types/pramaan";

const event: PublicEvent = {
  id: "11111111-1111-4111-8111-111111111111",
  name: "Vaigai Hack Night",
  themeConfig: { primaryColor: "#0b6f67", accentColor: "#ffc72c", badgeStyle: "arch", fields: ["name", "college", "role"] },
  logoUrl: null,
  hashtag: null,
  socialHandles: null,
  issuerName: "Meena",
};
const card: CardDraft = { languageCode: "ta-IN", fullNameEn: "Kartik Rao", fullNameNative: "கார்த்திக் ராவ்", fields: { college: "IIT Madras" } };
const reply: VoiceIntakeResponse = {
  cardDraft: card, draftToken: "t1", transcript: "", missingFields: ["role"], followUpQuestion: "What is your role?",
  readBackText: "read back", readBackAudioBase64: "UklGRg==", socialCaptionEn: "", socialCaptionNative: "",
};
const signal = new AbortController().signal;

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("recorder", () => {
  class FakeRecorder {
    static last: FakeRecorder;
    static isTypeSupported = (type: string) => type === "audio/mp4";
    state = "inactive";
    ondataavailable: (event: { data: Blob }) => void = () => {};
    onstop = () => {};
    constructor() { FakeRecorder.last = this; }
    start() { this.state = "recording"; }
    stop() {
      this.state = "inactive";
      this.ondataavailable({ data: new Blob(["sound"]) });
      this.onstop();
    }
  }
  const release = vi.fn();
  let hide: () => void;

  /** `loudness` is the sample byte the microphone returns: 128 is silence. */
  function phone(loudness = 200) {
    release.mockClear();
    vi.useFakeTimers();
    const page = { hidden: false, addEventListener: (_: string, run: () => void) => { hide = () => { page.hidden = true; run(); }; }, removeEventListener: vi.fn() };
    vi.stubGlobal("document", page);
    vi.stubGlobal("MediaRecorder", FakeRecorder);
    vi.stubGlobal("navigator", { mediaDevices: { getUserMedia: vi.fn(async () => ({ getTracks: () => [{ stop: release, addEventListener: vi.fn() }] })) } });
    vi.stubGlobal("AudioContext", class {
      state = "running";
      createAnalyser = () => ({ fftSize: 4, getByteTimeDomainData: (samples: Uint8Array) => samples.fill(loudness) });
      createMediaStreamSource = () => ({ connect: vi.fn() });
      close = async () => {};
    });
  }

  it("prefers WebM and falls back to MP4 for iPhones", () => {
    expect(pickFormat(() => true)?.extension).toBe("webm");
    expect(pickFormat((type) => type === "audio/mp4")).toEqual({ mimeType: "audio/mp4", extension: "mp4" });
    expect(pickFormat(() => false)).toBeNull();
  });

  it("gives the recording a type and name the server accepts, and lets the microphone go", async () => {
    phone();
    const recording = await startRecording(vi.fn(), signal);
    vi.advanceTimersByTime(3000);
    recording.stop();
    const file = await recording.result;
    expect([file.name, file.type]).toEqual(["recording.mp4", "audio/mp4"]);
    expect(release).toHaveBeenCalledTimes(1);
  });

  it("stops by itself before the 30 second limit", async () => {
    phone();
    const recording = await startRecording(vi.fn(), signal);
    expect(MAX_RECORDING_MS).toBeLessThan(30_000);
    vi.advanceTimersByTime(MAX_RECORDING_MS);
    await expect(recording.result).resolves.toBeInstanceOf(File);
    expect(release).toHaveBeenCalled();
  });

  it("keeps what was said when the phone is locked", async () => {
    phone();
    const recording = await startRecording(vi.fn(), signal);
    vi.advanceTimersByTime(5000);
    hide();
    await expect(recording.result).resolves.toBeInstanceOf(File);
  });

  it("explains silent and too short recordings", async () => {
    phone(128);
    const silent = await startRecording(vi.fn(), signal);
    vi.advanceTimersByTime(3000);
    silent.stop();
    await expect(silent.result).rejects.toMatchObject({ reason: "silent" });
    phone();
    const short = await startRecording(vi.fn(), signal);
    vi.advanceTimersByTime(200);
    short.stop();
    await expect(short.result).rejects.toMatchObject({ reason: "too-short" });
    expect(release).toHaveBeenCalled();
  });

  it("lets the microphone go when the person leaves, even while being asked", async () => {
    phone();
    const during = new AbortController();
    await startRecording(vi.fn(), during.signal);
    during.abort();
    expect(release).toHaveBeenCalledTimes(1);
    phone();
    const asking = new AbortController();
    const started = startRecording(vi.fn(), asking.signal);
    asking.abort();
    await expect(started).rejects.toBeDefined();
    expect(release).toHaveBeenCalledTimes(1);
  });

  it("has its own message for each microphone problem", async () => {
    const reasons = ["NotAllowedError", "NotFoundError", "NotReadableError"].map((name) => microphoneProblem(Object.assign(new Error(), { name })).reason);
    expect(reasons).toEqual(["denied", "no-microphone", "busy"]);
    vi.stubGlobal("navigator", {});
    await expect(startRecording(vi.fn(), signal)).rejects.toMatchObject({ reason: "unsupported" });
  });
});

describe("requests", () => {
  const where = { eventId: event.id, languageCode: "ta-IN" as const };
  const audio = new File(["x"], "recording.webm", { type: "audio/webm" });
  const answer = (body: string, init?: ResponseInit) => vi.stubGlobal("fetch", vi.fn(async () => new Response(body, init)));

  it("says how long to wait when the limit is reached", async () => {
    answer('{"error":"Too many","code":"RATE_LIMITED"}', { status: 429, headers: { "Retry-After": "17" } });
    await expect(sendVoice(where, audio, signal)).rejects.toMatchObject({ message: expect.stringContaining("17 seconds") });
  });

  it("shows the routes' own messages and hides crashes", async () => {
    answer('{"error":"No speech was heard.","code":"EMPTY_TRANSCRIPT"}', { status: 422 });
    await expect(sendVoice(where, audio, signal)).rejects.toMatchObject({ message: "No speech was heard.", mustRestart: false, canRetry: false });
    answer('{"error":"Badge expired","code":"DRAFT_EXPIRED"}', { status: 400 });
    await expect(confirmCard({ eventId: event.id, draftToken: "t" }, signal)).rejects.toMatchObject({ mustRestart: true });
    for (const body of ["<html>stack trace</html>", '{"error":"relation cards"}']) {
      answer(body, { status: 500 });
      await expect(sendVoice(where, audio, signal)).rejects.toMatchObject({ message: "Something went wrong. Try again.", canRetry: true });
    }
  });

  it("explains being offline and taking too long", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    await expect(sendVoice(where, audio, signal)).rejects.toMatchObject({ code: "OFFLINE", canRetry: true });
    vi.useFakeTimers();
    vi.stubGlobal("fetch", (_: string, init: RequestInit) => new Promise((_resolve, reject) => init.signal!.addEventListener("abort", () => reject(new Error("aborted")))));
    const slow = expect(sendVoice(where, audio, signal)).rejects.toMatchObject({ code: "TIMEOUT" });
    await vi.advanceTimersByTimeAsync(90_000);
    await slow;
  });
});

const nothing = () => {};
const check = (draft: Draft, loadingSound = false, soundFailed = false) =>
  renderToStaticMarkup(createElement(CheckStep, { mode: "check", onMode: nothing, event, draft, playing: false, loadingSound, soundFailed, onHear: nothing, onTap: nothing, onChange: nothing, onConfirm: nothing, onCorrection: nothing, onType: nothing, onLetter: nothing, onRestart: nothing }));

describe("the draft on the phone", () => {
  it("names what is missing", () => {
    expect(missingLabels(card, event.themeConfig.fields)).toEqual(["Role"]);
    expect(missingLabels({ ...card, fullNameEn: " " }, [])).toEqual(["Name"]);
  });

  it("shows the badge while its sound is still on the way", () => {
    const later = fromVoice({ ...reply, readBackAudioBase64: null, readBackToken: "sound" });
    expect(check(later, true)).toContain("Getting the sound");
    expect(check(later)).toContain("Hear it");
    expect(check(later)).not.toContain("did not load");
    expect(check(later, false, true)).toContain("The sound did not load");
    expect(check(fromVoice({ ...reply, readBackAudioBase64: null }))).not.toContain("Hear it");
    expect(afterTyping(later, {}).readBackToken).toBeNull();
  });

  it("drops the read-back once something was typed, because it is out of date", () => {
    expect(check(fromVoice(reply))).toContain("read back");
    expect(check(afterTyping(fromVoice(reply), { fields: { role: "Mentor" } }))).not.toContain("read back");
  });

  it("takes the server's badge after a spoken correction, with nothing typed left over it", () => {
    const typed: Draft = { ...fromVoice(reply), edits: { fields: { college: "NIT Trichy" } } };
    const next = afterCorrection(typed, { updatedDraft: { ...card, fields: { college: "NIT Surat" } }, draftToken: "t2", transcript: "", readBackText: "again", readBackAudioBase64: null });
    expect(next).toMatchObject({ token: "t2", readBackText: "again", edits: {} });
    expect(shownCard(next).fields.college).toBe("NIT Surat");
  });
});

describe("screens", () => {
  it("offers all ten languages in their own script, or skips to the fixed one", () => {
    const open = renderToStaticMarkup(createElement(ParticipantFlow, { origin: "https://pramaan.example", event }));
    for (const { nativeName, englishName } of SUPPORTED_LANGUAGES) {
      expect(open).toContain(nativeName);
      expect(open).toContain(englishName);
    }
    expect(open).toContain('lang="or"');
    const fixed = renderToStaticMarkup(createElement(ParticipantFlow, { origin: "https://pramaan.example", event: { ...event, themeConfig: { ...event.themeConfig, language: "bn-IN" } } }));
    expect(fixed).toContain(phrase("tapToSpeak", "bn-IN").native);
    expect(fixed).not.toContain("Change language");
  });

  it("writes every phrase in the right script", () => {
    for (const { code } of SUPPORTED_LANGUAGES) {
      for (const key of ["sayThis", "tapToSpeak", "tapToStop", "uploadLetter", "working", "checkBadge", "hearIt", "looksGood", "speakCorrection", "sayWhatToChange", "typeCorrection", "waiting", "approved"] as const) {
        expect(isEntirelyInScript(phrase(key, code).native, code), `${code} ${key}`).toBe(true);
      }
    }
  });

  it("shows the person's own badge, not the sample", () => {
    const html = renderToStaticMarkup(createElement(BadgePreview, { event, issuerName: "Meena", holder: card }));
    expect(html).toContain("Kartik Rao");
    expect(html).toContain("IIT Madras");
    expect(html).not.toContain("Role");
    expect(html).not.toContain("Ezhil");
  });

  it("never offers Looks good without a name, and never shows the organiser's notes", () => {
    expect(check(fromVoice(reply))).toContain("Looks good");
    expect(check(fromVoice({ ...reply, cardDraft: { ...card, fullNameEn: "", fullNameNative: "" } }))).not.toContain("Looks good");
    const letter = fromDocument({ draftToken: "t", cardDraft: card, readBackText: "", readBackAudioBase64: null, status: "flagged", extractedFields: {}, fullNameEn: "", fullNameNative: "", prismConfidence: 0.4, flagReasons: ["Names differ"] });
    expect(check(letter)).not.toContain("Names differ");
  });
});
