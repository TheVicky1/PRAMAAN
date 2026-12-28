import { GENERIC, ParticipateError, call } from "@/components/participate/participate-api";
import type { PublicEvent } from "@/lib/events/public-event";
import type { CardStatus, LanguageCode } from "@/types/pramaan";

export interface Participant {
  id: string;
  email: string;
  name: string;
}

export interface MyBadge {
  cardId: string;
  status: CardStatus;
  languageCode: LanguageCode;
  fullNameEn: string;
  fullNameNative: string;
  fields: Record<string, string>;
  event: PublicEvent;
}

const post = (body?: unknown): RequestInit =>
  body === undefined ? { method: "POST" } : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) };
const get = (): RequestInit => ({ cache: "no-store" });

/** Refusals get the words given here, never the server's own. */
async function ask<T>(path: string, init: RequestInit, signal: AbortSignal, words: Record<number, string> = {}): Promise<T> {
  try {
    return await call<T>(`/api/participant/${path}`, init, signal);
  } catch (error) {
    // Being offline and a slow reply already have good words.
    if (!(error instanceof ParticipateError) || error.status === 0) throw error;
    if (error.status === 429) {
      throw words[429] ? new ParticipateError(`${words[429]} Try again in ${error.wait}.`, error.code, 429, error.wait) : error;
    }
    throw new ParticipateError(words[error.status] ?? GENERIC, error.code, error.status);
  }
}

export const register = async (input: { name: string; email: string; password: string }, signal: AbortSignal) =>
  (await ask<{ participant: Participant }>("register", post(input), signal, {
    400: "Check your name and email. The password needs at least 8 characters.",
    409: "This email already has an account. Sign in instead.",
    429: "Too many tries.",
  })).participant;

export const signIn = async (input: { email: string; password: string }, signal: AbortSignal) =>
  (await ask<{ participant: Participant }>("login", post(input), signal, {
    400: "Check your email and password.",
    401: "The email or password is not right.",
    429: "Too many tries.",
  })).participant;

export const signOut = (signal: AbortSignal) =>
  ask<unknown>("logout", post(), signal).catch((error: unknown) => {
    // The reply may have no body, and that still means it worked.
    if (!(error instanceof ParticipateError && error.status >= 200 && error.status < 300)) throw error;
  });

export const signedOut = (error: unknown) => error instanceof ParticipateError && error.status === 401;

/** Null when nobody is signed in. */
export const whoAmI = async (signal: AbortSignal): Promise<Participant | null> => {
  try {
    return (await ask<{ participant: Participant }>("me", get(), signal)).participant;
  } catch (error) {
    if (signedOut(error)) return null;
    throw error;
  }
};

export const listBadges = async (signal: AbortSignal) => (await ask<{ cards: MyBadge[] }>("cards", get(), signal)).cards;

const CANT_SAVE = "This badge can't be saved to an account. It still works from the event link.";

export const saveBadge = (claimToken: string, signal: AbortSignal) =>
  ask<{ cardId: string }>("cards", post({ claimToken }), signal, {
    400: CANT_SAVE,
    401: "You were signed out. Sign in again to save your badge.",
    403: CANT_SAVE,
    404: CANT_SAVE,
    409: "This badge is already saved in another account. It still works from the event link.",
    410: CANT_SAVE,
  });
