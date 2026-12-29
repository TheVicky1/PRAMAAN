import type {
  ConfirmCardRequest,
  ConfirmCardResponse,
  DocIntakeResponse,
  LanguageCode,
  ReadBackResponse,
  PublicVerifyResponse,
  VoiceCorrectResponse,
  VoiceIntakeResponse,
} from "@/types/pramaan";

const TIMEOUT_MS = 90_000;
export const GENERIC = "Something went wrong. Try again.";

/** Limits can last a minute or a day. */
function waitFor(seconds: number): string {
  const [count, unit] = seconds < 120 ? [seconds, "second"] : seconds < 7200 ? [Math.ceil(seconds / 60), "minute"] : [Math.ceil(seconds / 3600), "hour"];
  return `${count} ${unit}${count === 1 ? "" : "s"}`;
}

export class ParticipateError extends Error {
  constructor(message: string, readonly code = "UNKNOWN", readonly status = 0, /** After too many requests, like "40 seconds". */ readonly wait = "") {
    super(message);
    this.name = "ParticipateError";
  }
  /** The same thing can work a moment later. Anything else needs a change first. */
  get canRetry() {
    return this.status === 0 || this.status === 429 || this.status >= 500;
  }
  /** The draft or the event is gone, so sending the same thing again can't work. */
  get mustRestart() {
    return this.code === "DRAFT_EXPIRED" || this.code === "EVENT_NOT_FOUND";
  }
}

/** Turns anything thrown into words that can be shown on screen. */
export const toProblem = (error: unknown) =>
  error instanceof ParticipateError ? error : new ParticipateError(GENERIC);

export async function call<T>(path: string, init: RequestInit, signal: AbortSignal): Promise<T> {
  // AbortSignal.any() would be shorter, but phones from 2023 don't have it.
  const request = new AbortController();
  const abort = () => request.abort();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    abort();
  }, TIMEOUT_MS);
  signal.addEventListener("abort", abort, { once: true });
  let response: Response;
  let data: unknown;
  try {
    response = await fetch(path, { ...init, signal: request.signal });
    // A crashed route answers with an HTML page, so the body may not be JSON.
    data = await response.json().catch((error: unknown) => {
      // By name: Safari throws a DOMException here, not a SyntaxError.
      if (error instanceof Error && error.name === "SyntaxError") return null;
      throw error;
    });
  } catch {
    if (timedOut) throw new ParticipateError("This is taking too long. Try again.", "TIMEOUT");
    throw new ParticipateError("Could not reach the server. Check your connection and try again.", "OFFLINE");
  } finally {
    clearTimeout(timer);
    signal.removeEventListener("abort", abort);
  }
  if (response.ok && data) return data as T;

  const { error, code } = (data ?? {}) as { error?: string; code?: string };
  if (response.status === 429) {
    const wait = waitFor(Number(response.headers.get("Retry-After")) || 60);
    throw new ParticipateError(`Many people are using this right now. Try again in ${wait}.`, "RATE_LIMITED", 429, wait);
  }
  // Only messages the routes wrote on purpose carry a code.
  throw new ParticipateError((code && error) || GENERIC, code, response.status);
}

export function form(parts: Record<string, string | File>): RequestInit {
  const body = new FormData();
  for (const [key, value] of Object.entries(parts)) body.append(key, value);
  return { method: "POST", body };
}

interface Where {
  eventId: string;
  languageCode: LanguageCode;
}

/** The badge comes back first and its sound is fetched after, so nobody waits for the sound to see the badge. */
const LATER = { audioLater: "1" };

export const getReadBack = (token: string, signal: AbortSignal) =>
  call<ReadBackResponse>(
    "/api/read-back",
    { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token }) },
    signal
  );

export const sendVoice = (where: Where, audio: File, signal: AbortSignal) =>
  call<VoiceIntakeResponse>("/api/voice-intake", form({ ...where, audio, ...LATER }), signal);

/** Starts a badge from the name on a post they made here. */
export const sendName = (where: Where, name: { fullNameEn: string; fullNameNative: string }, signal: AbortSignal) =>
  call<VoiceIntakeResponse>(
    "/api/name-intake",
    { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...where, ...name }) },
    signal
  );

export const sendCorrection = (where: Where, audio: File, draftToken: string, edits: ConfirmCardRequest["edits"], signal: AbortSignal) =>
  call<VoiceCorrectResponse>("/api/voice-correct", form({ ...where, audio, draftToken, edits: JSON.stringify(edits ?? {}), ...LATER }), signal);

/** `spoken` is what the person already said, so the two can be compared. */
export const sendDocument = (where: Where, document: File, spoken: VoiceIntakeResponse["cardDraft"] | null, signal: AbortSignal) =>
  call<DocIntakeResponse>(
    "/api/doc-intake",
    form({ ...where, document, ...LATER, ...(spoken && { spokenDraft: JSON.stringify(spoken) }) }),
    signal
  );

export const confirmCard = (body: ConfirmCardRequest, signal: AbortSignal) =>
  // The token lets this phone save the badge to an account.
  call<ConfirmCardResponse & { claimToken?: string }>(
    "/api/cards/confirm",
    { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) },
    signal
  );

export const getCard = (cardId: string, signal: AbortSignal) =>
  call<PublicVerifyResponse>(`/api/verify/${encodeURIComponent(cardId)}`, { cache: "no-store" }, signal);
