// Voice typing with the browser's own speech recognition. Not Sarvam: these
// spellings are what Sarvam is marked against, so it must not write them.

import { MAX_NAME_LENGTH } from "@/lib/agnipariksha/items";
import { isEntirelyInScript, scriptNameOf } from "@/lib/intake/doc-fields";
import type { LanguageCode } from "@/types/pramaan";

/** Only the parts used here. TypeScript has no types for it. */
interface Recognition {
  lang: string;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
}
type RecognitionClass = new () => Recognition;

const MAX_LISTEN_MS = 10_000;
/** Some browsers never report the end after being told to stop. */
const STOP_GRACE_MS = 3_000;

const NOT_HEARD = "We didn't catch that. Try again, or type it.";
const PROBLEMS: Record<string, string> = {
  "not-allowed": "The microphone or voice typing is blocked. Allow it in your browser settings, or type it.",
  "service-not-allowed": "The microphone or voice typing is blocked. Allow it in your browser settings, or type it.",
  "audio-capture": "We can't find a microphone. Please type it.",
  "language-not-supported": "Your browser can't write this language from voice. Please type it.",
  "no-speech": NOT_HEARD,
};
const FAILED = "Voice typing isn't working in this browser right now. Please type it.";

export function dictationClass(): RecognitionClass | undefined {
  const scope = globalThis as { SpeechRecognition?: RecognitionClass; webkitSpeechRecognition?: RecognitionClass };
  return scope.SpeechRecognition ?? scope.webkitSpeechRecognition;
}

/** Browsers use the standard tag for Odia, and Chrome names the script for Punjabi. */
export function dictationTag(language: LanguageCode | "en-IN"): string {
  if (language === "od-IN") return "or-IN";
  return language === "pa-IN" ? "pa-Guru-IN" : language;
}

/** What goes in the box, or why it can't. */
export function heardText(transcript: string, language: LanguageCode | "en-IN"): { text: string } | { problem: string } {
  const text = transcript.replace(/[\s.,!?।॥]+$/u, "").trim().slice(0, MAX_NAME_LENGTH);
  if (!text) return { problem: NOT_HEARD };
  if (language !== "en-IN" && !isEntirelyInScript(text, language)) {
    return { problem: `Your browser didn't write that in ${scriptNameOf(language)} script. Try again, or type it.` };
  }
  return { text };
}

export interface Dictation {
  /** Ends listening and keeps what was heard. */
  stop: () => void;
  /** Ends listening and reports nothing. */
  cancel: () => void;
}

/** Listens once. `onDone` runs at most once. */
export function listen(language: LanguageCode | "en-IN", onDone: (result: { text: string } | { problem: string }) => void): Dictation {
  const Recognizer = dictationClass();
  if (!Recognizer) {
    onDone({ problem: FAILED });
    return { stop: () => undefined, cancel: () => undefined };
  }
  const recognition = new Recognizer();
  recognition.lang = dictationTag(language);
  let transcript = "";
  let problem: string | undefined;
  let done = false;
  let timer: ReturnType<typeof setTimeout>;

  const close = () => {
    done = true;
    clearTimeout(timer);
  };
  const finish = () => {
    if (done) return;
    close();
    onDone(!transcript && problem ? { problem } : heardText(transcript, language));
  };
  const stop = () => {
    if (done) return;
    clearTimeout(timer);
    timer = setTimeout(() => {
      finish();
      recognition.abort();
    }, STOP_GRACE_MS);
    recognition.stop();
  };

  recognition.onresult = ({ results }) => {
    transcript = Array.from(results, (result) => result[0].transcript).join(" ");
  };
  recognition.onerror = ({ error }) => {
    problem = PROBLEMS[error] ?? FAILED;
  };
  recognition.onend = finish;
  timer = setTimeout(stop, MAX_LISTEN_MS);
  try {
    recognition.start();
  } catch {
    problem = FAILED;
    finish();
  }
  return {
    stop,
    cancel: () => {
      if (done) return;
      close();
      recognition.abort();
    },
  };
}
