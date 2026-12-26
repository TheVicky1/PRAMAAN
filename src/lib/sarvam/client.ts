export const SARVAM_BASE_URL =
  process.env.SARVAM_API_BASE_URL ?? "https://api.sarvam.ai";

export class SarvamApiError extends Error {
  readonly status: number;
  readonly endpoint: string;
  readonly details?: string;

  constructor(message: string, status: number, endpoint: string, details?: string) {
    super(message);
    this.name = "SarvamApiError";
    this.status = status;
    this.endpoint = endpoint;
    this.details = details;
  }
}

export function getSarvamApiKey(): string {
  const key = process.env.SARVAM_API_KEY?.trim();
  if (!key) {
    throw new SarvamApiError(
      "SARVAM_API_KEY environment variable is not configured.",
      500,
      "config"
    );
  }
  return key;
}

export interface SarvamRequestOptions {
  timeoutMs?: number;
  retries?: number;
  headers?: Record<string, string>;
}

const RETRYABLE_STATUSES = new Set([429, 500, 502, 503, 504]);

async function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function sarvamFetchJson<T>(
  endpoint: string,
  init: RequestInit,
  options: SarvamRequestOptions = {}
): Promise<T> {
  const apiKey = getSarvamApiKey();
  const timeoutMs = options.timeoutMs ?? 20_000;
  const maxRetries = options.retries ?? 1;
  const url = `${SARVAM_BASE_URL}${endpoint.startsWith("/") ? endpoint : `/${endpoint}`}`;

  let lastError: unknown;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const headers = new Headers(init.headers);
      headers.set("api-subscription-key", apiKey);
      if (options.headers) {
        for (const [k, v] of Object.entries(options.headers)) {
          headers.set(k, v);
        }
      }

      const response = await fetch(url, {
        ...init,
        headers,
        signal: controller.signal,
      });

      if (!response.ok) {
        const bodyText = await response.text().catch(() => "");
        if (RETRYABLE_STATUSES.has(response.status) && attempt < maxRetries) {
          await sleep(250 * (attempt + 1));
          continue;
        }
        throw new SarvamApiError(
          `Sarvam API request failed (${response.status}) on ${endpoint}`,
          response.status,
          endpoint,
          bodyText.slice(0, 500)
        );
      }

      // Some endpoints answer with no body (DELETE /voices/delete/{id} is 204).
      const bodyText = await response.text();
      if (!bodyText.trim()) {
        return undefined as T;
      }
      try {
        return JSON.parse(bodyText) as T;
      } catch {
        // Not retried: the request itself succeeded, so sending it again
        // would repeat (and bill) the work.
        throw new SarvamApiError(
          `Sarvam API returned a non-JSON body on ${endpoint}`,
          502,
          endpoint
        );
      }
    } catch (error) {
      lastError = error;
      if (error instanceof SarvamApiError) {
        throw error;
      }
      if (attempt < maxRetries) {
        await sleep(250 * (attempt + 1));
        continue;
      }
    } finally {
      clearTimeout(timer);
    }
  }

  throw new SarvamApiError(
    lastError instanceof Error ? lastError.message : "Sarvam API request failed",
    504,
    endpoint
  );
}
