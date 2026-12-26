import { sarvamFetchJson } from "./client";
import type { ChatMessage } from "./llm";

export const DEFAULT_SECOND_MODEL = "gemma4";

/** Model id for the second opinion. Read at call time so it can be changed per deploy. */
export function secondModelId(): string {
  return process.env.SARVAM_SECOND_MODEL?.trim() || DEFAULT_SECOND_MODEL;
}

interface TokenFactoryResponse {
  choices?: Array<{ message?: { content?: string | null } }>;
}

/**
 * Calls a Token Factory open model on `/v2/chat/completions`.
 * These models reason at high effort by default, so the effort is set low
 * and `max_tokens` is always sent. Returns the reply text, which may be empty.
 */
export async function secondOpinionComplete(params: {
  messages: ChatMessage[];
  maxTokens?: number;
}): Promise<string> {
  const data = await sarvamFetchJson<TokenFactoryResponse>(
    "/v2/chat/completions",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: secondModelId(),
        messages: params.messages,
        temperature: 0.1,
        max_tokens: params.maxTokens ?? 2048,
        reasoning_effort: "low",
      }),
    },
    { timeoutMs: 30_000, retries: 0 }
  );

  return (data?.choices?.[0]?.message?.content ?? "").trim();
}
