/**
 * Day-1 Smoke Test CLI (PRD Section 12)
 * Run: npm run smoke:day1
 *
 * Verifies live Sarvam API connectivity for:
 * - Sarvam 105B (reasoning_effort="none" latency & JSON structuring)
 * - Mayura (transliteration in native script)
 * - Prism (/v2/systemone match check)
 * - Bulbul (bulbul:v4-flash TTS)
 */

import { existsSync } from "node:fs";

if (existsSync(".env.local") && typeof process.loadEnvFile === "function") {
  process.loadEnvFile(".env.local");
}

const BASE_URL = process.env.SARVAM_API_BASE_URL ?? "https://api.sarvam.ai";
const API_KEY = process.env.SARVAM_API_KEY?.trim();

interface SmokeCheck {
  name: string;
  run: () => Promise<string>;
}

async function postJson(endpoint: string, body: unknown): Promise<Record<string, unknown>> {
  if (!API_KEY) {
    throw new Error("SARVAM_API_KEY is not set.");
  }
  const res = await fetch(`${BASE_URL}${endpoint}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "api-subscription-key": API_KEY,
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`HTTP ${res.status}: ${text.slice(0, 200)}`);
  }
  return (await res.json()) as Record<string, unknown>;
}

const checks: SmokeCheck[] = [
  {
    name: "Sarvam 105B (reasoning_effort=none)",
    run: async () => {
      const t0 = Date.now();
      const data = await postJson("/v2/chat/completions", {
        model: "sarvam-105b",
        reasoning_effort: "none",
        temperature: 0.1,
        max_tokens: 120,
        messages: [
          { role: "system", content: "Return JSON with keys: name, college." },
          { role: "user", content: "Hi, I am Aarav Sharma from IIT Bombay." },
        ],
      });
      const ms = Date.now() - t0;
      const choices = data.choices as Array<{ message?: { content?: string } }> | undefined;
      const content = choices?.[0]?.message?.content ?? "";
      return `${ms}ms -> ${content.slice(0, 80)}`;
    },
  },
  {
    name: "Mayura Transliterate (en-IN -> hi-IN)",
    run: async () => {
      const data = await postJson("/transliterate", {
        input: "Aarav Sharma",
        source_language_code: "en-IN",
        target_language_code: "hi-IN",
        spoken_form: false,
      });
      return `Output: ${String(data.transliterated_text ?? "")}`;
    },
  },
  {
    name: "Sarvam Prism (/v2/systemone)",
    run: async () => {
      const data = await postJson("/v2/systemone", {
        question: 'Do "Karthik" and "Kartik" refer to the same Indian name variant?',
        context: "Participant spoken intro vs college admission letter.",
      });
      return `Answer=${String(data.answer)}, Prob=${String(data.probability ?? data.confidence ?? "n/a")}`;
    },
  },
  {
    name: "Bulbul v4-flash TTS (hi-IN)",
    run: async () => {
      const data = await postJson("/text-to-speech", {
        inputs: ["नमस्ते आरव शर्मा, आपका कार्ड तैयार है।"],
        target_language_code: "hi-IN",
        model: "bulbul:v4-flash",
        speaker: "anushka",
      });
      const audios = data.audios as string[] | undefined;
      return `Audio base64 length: ${audios?.[0]?.length ?? 0}`;
    },
  },
];

async function main(): Promise<void> {
  if (!API_KEY) {
    console.error("ERROR: Set SARVAM_API_KEY in .env.local or environment before running smoke:day1.");
    process.exit(1);
  }

  let failures = 0;
  for (const check of checks) {
    try {
      const detail = await check.run();
      console.log(`PASS | ${check.name} | ${detail}`);
    } catch (err) {
      failures++;
      console.error(`FAIL | ${check.name} | ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  if (failures > 0) {
    process.exit(1);
  }
}

main();
