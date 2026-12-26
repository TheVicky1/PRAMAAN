import type { CardRecord, EventConfig, EventThemeConfig } from "@/types/pramaan";

const GENERIC = "Something went wrong. Try again.";

export class OrganiserApiError extends Error {
  constructor(message: string, readonly status: number, readonly code?: string) {
    super(message);
    this.name = "OrganiserApiError";
  }
  get sessionEnded() {
    return this.code === "SESSION_ENDED";
  }
}

/** Turns anything thrown into words that can be shown on screen. */
export function toApiError(error: unknown): OrganiserApiError {
  return error instanceof OrganiserApiError ? error : new OrganiserApiError(GENERIC, 0);
}

async function call<T>(path: string, method: "GET" | "POST" | "PATCH", body?: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, {
      method,
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new OrganiserApiError("Could not reach the server. Check your connection and try again.", 0);
  }

  // A crashed route answers with an HTML page, so the body may not be JSON.
  const data: unknown = await response.json().catch(() => null);
  if (response.ok && data) return data as T;

  const { error, code } = (data ?? {}) as { error?: string; code?: string };
  if (response.status === 401 && !path.startsWith("/api/auth/")) {
    throw new OrganiserApiError("Your session ended. Sign in again.", 401, "SESSION_ENDED");
  }
  // Server faults can carry database details, so they are never shown.
  const readable = response.status >= 400 && response.status < 500 && error;
  throw new OrganiserApiError(readable || GENERIC, response.status, code);
}

export const signIn = (input: { email: string; password: string }) =>
  call<unknown>("/api/auth/login", "POST", input);

export const register = (input: { name: string; email: string; password: string }) =>
  call<unknown>("/api/auth/register", "POST", input);

export const signOut = () => call<unknown>("/api/auth/logout", "POST");

export const listEvents = async () =>
  (await call<{ events: EventConfig[] }>("/api/events", "GET")).events;

export const previewTheme = (input: { name: string; prompt: string }) =>
  call<{ themeConfig: EventThemeConfig; generated: boolean }>("/api/events/preview", "POST", input);

export interface NewEvent {
  name: string;
  prompt: string;
  themeConfig: EventThemeConfig;
  logoUrl: string | null;
  hashtag: string | null;
  socialHandles: string | null;
}

export const createEvent = async (input: NewEvent) =>
  (await call<{ event: EventConfig }>("/api/events", "POST", input)).event;

export const listCards = async (eventId?: string) =>
  (await call<{ cards: CardRecord[] }>(`/api/cards${eventId ? `?eventId=${encodeURIComponent(eventId)}` : ""}`, "GET")).cards;

export type CardAction = "approve" | "revoke";

export const setCardStatus = async (cardId: string, action: CardAction) =>
  (await call<{ card: CardRecord }>(`/api/cards/${encodeURIComponent(cardId)}`, "PATCH", { action })).card;
