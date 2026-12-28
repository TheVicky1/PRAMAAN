import { sarvamFetchJson, type SarvamRequestOptions } from "./client";

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface ChatCompletionParams {
  messages: ChatMessage[];
  model?: string;
  temperature?: number;
  maxTokens?: number;
  reasoningEffort?: "none" | "low" | "medium" | "high";
  /** The answer is JSON that follows this schema. */
  jsonSchema?: { name: string; schema: Record<string, unknown> };
  /** How long to wait, and how often to try again. */
  request?: SarvamRequestOptions;
}

interface ChatCompletionResponse {
  choices?: Array<{
    message?: {
      content?: string;
    };
  }>;
}

/**
 * Calls Sarvam 105B (`/v2/chat/completions`) with `reasoning_effort="none"`
 * by default for low-latency live interactions (~0.3s vs ~8.9s).
 */
export async function chatComplete(
  params: ChatCompletionParams
): Promise<string> {
  const data = await sarvamFetchJson<ChatCompletionResponse>(
    "/v2/chat/completions",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: params.model ?? "sarvam-105b",
        messages: params.messages,
        temperature: params.temperature ?? 0.2,
        max_tokens: params.maxTokens ?? 1024,
        reasoning_effort: params.reasoningEffort ?? "none",
        ...(params.jsonSchema && {
          response_format: { type: "json_schema", json_schema: { ...params.jsonSchema, strict: true } },
        }),
      }),
    },
    params.request
  );

  return (data?.choices?.[0]?.message?.content ?? "").trim();
}

export interface StructuredFieldsResult {
  fullNameEn: string;
  fields: Record<string, string>;
  missingFields: string[];
  followUpQuestion: string | null;
}

/**
 * Extracts structured card fields from a free-speech transcript using Sarvam 105B.
 */
export async function structureFieldsFromSpeech(params: {
  transcript: string;
  requiredFields: string[];
  languageName: string;
}): Promise<StructuredFieldsResult> {
  const systemPrompt = [
    "You extract structured ID card fields from a spoken introduction.",
    "Return ONLY valid JSON with keys: fullNameEn (string), fields (object of string->string), missingFields (string[]), followUpQuestion (string or null).",
    `Required fields: ${params.requiredFields.join(", ")}.`,
    `If any required field is missing, list it in missingFields and write a short polite followUpQuestion in ${params.languageName} (native script).`,
  ].join(" ");

  const raw = await chatComplete({
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: params.transcript },
    ],
    temperature: 0.1,
  });

  const jsonMatch = raw.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    return {
      fullNameEn: "",
      fields: {},
      missingFields: params.requiredFields,
      followUpQuestion: null,
    };
  }

  try {
    const parsed = JSON.parse(jsonMatch[0]) as {
      fullNameEn?: unknown;
      fields?: Record<string, unknown>;
      missingFields?: unknown;
      followUpQuestion?: unknown;
    };
    const normalizedFields: Record<string, string> = {};
    if (parsed.fields && typeof parsed.fields === "object") {
      for (const [k, v] of Object.entries(parsed.fields)) {
        if (v !== null && v !== undefined) {
          normalizedFields[k] = String(v).trim();
        }
      }
    }
    return {
      fullNameEn: typeof parsed.fullNameEn === "string" ? parsed.fullNameEn.trim() : "",
      fields: normalizedFields,
      missingFields: Array.isArray(parsed.missingFields)
        ? parsed.missingFields.map((item) => String(item).trim()).filter(Boolean)
        : [],
      followUpQuestion:
        typeof parsed.followUpQuestion === "string" ? parsed.followUpQuestion.trim() : null,
    };
  } catch {
    return {
      fullNameEn: "",
      fields: {},
      missingFields: params.requiredFields,
      followUpQuestion: null,
    };
  }
}
