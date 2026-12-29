import { call, form, toProblem } from "@/components/participate/participate-api";
import type { Angle, PostText, Voice } from "@/lib/post/posts";
import type { SpokenName } from "@/lib/post/names";
import type { Changed } from "@/lib/post/writer";
import type { LanguageCode } from "@/types/pramaan";

export interface About {
  languageCode: LanguageCode;
  event: string;
  said: string[];
  /** English spellings to keep. */
  names?: string[];
}

export interface FirstAnswer {
  said: string;
  question: string;
  questionToken: string | null;
  name: string;
  nameNative: string;
  event: string;
  names: SpokenName[];
}

const json = (body: object): RequestInit => ({ method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

/** An answer is a recording, or text that was typed. */
const answer = (given: File | string): Record<string, string | File> => (typeof given === "string" ? { text: given } : { audio: given });

export const hearFirst = (given: File | string, languageCode: LanguageCode, signal: AbortSignal) =>
  call<FirstAnswer>("/api/post/listen", form({ ...answer(given), languageCode, ask: "1" }), signal);

export const hear = (given: File | string, languageCode: LanguageCode, signal: AbortSignal) =>
  call<{ said: string }>("/api/post/listen", form({ ...answer(given), languageCode }), signal).then(({ said }) => said);

export const writeName = (name: string, languageCode: LanguageCode, signal: AbortSignal) =>
  call<{ english: string; native: string }>("/api/post/name", json({ name, languageCode }), signal);

/** "Hello, I am (name)" as a WAV, in base64. */
export const sayHello = (name: string, nameNative: string, languageCode: LanguageCode, signal: AbortSignal) =>
  call<{ audioBase64: string }>("/api/post/voice", json({ name, nameNative, languageCode }), signal).then(({ audioBase64 }) => audioBase64);

/**
 * One post. Now and then the checks throw away what Sarvam wrote, and the next
 * try is usually fine, so that is asked for once more. Being busy or offline is not.
 */
export const write = (about: About, angle: Angle, voice: Voice, signal: AbortSignal) => {
  const once = () => call<{ post: PostText }>("/api/post/write", json({ ...about, angle, voice }), signal).then(({ post }) => post);
  return once().catch((error: unknown) => {
    if (toProblem(error).code !== "NO_POST" || signal.aborted) throw error;
    return once();
  });
};

export const change = (about: About, voice: Voice, post: PostText, wish: string, signal: AbortSignal) =>
  call<Changed>("/api/post/change", json({ ...about, voice, post, wish }), signal);
