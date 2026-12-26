import { sarvamFetchJson } from "./client";

export type PrismVerdict = "auto_match" | "needs_review" | "mismatch";

export interface PrismMatchResult {
  isMatch: boolean;
  probability: number;
  verdict: PrismVerdict;
  reason?: string;
}

interface PrismApiResponse {
  answer?: boolean | string;
  probability?: number;
  confidence?: number;
  reason?: string;
}

/**
 * Classifies Prism probability into a 3-band decision:
 * - >= 0.80 & yes -> auto_match
 * - 0.40..0.79 -> needs_review (ask human / flag for organiser)
 * - < 0.40 or no -> mismatch (flagged)
 */
export function classifyPrismBand(
  isYes: boolean,
  probability: number
): PrismVerdict {
  if (isYes && probability >= 0.8) {
    return "auto_match";
  }
  if (probability >= 0.4) {
    return "needs_review";
  }
  return "mismatch";
}

/**
 * Calls Sarvam Prism (`/v2/systemone`) for text-only yes/no verification
 * with probability (e.g., does spoken name match document name?).
 */
export async function verifyMatchWithPrism(params: {
  spokenName: string;
  documentName: string;
  context?: string;
}): Promise<PrismMatchResult> {
  const data = await sarvamFetchJson<PrismApiResponse>("/v2/systemone", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      question: `Do the spoken name "${params.spokenName}" and document name "${params.documentName}" refer to the same person?`,
      context: params.context ?? "",
    }),
  });

  const isMatch =
    typeof data.answer === "boolean"
      ? data.answer
      : String(data.answer ?? "").toLowerCase().startsWith("y");
  const probability = Number(data.probability ?? data.confidence ?? (isMatch ? 0.85 : 0.2));
  const clampedProb = Math.max(0, Math.min(1, Number.isFinite(probability) ? probability : 0.5));

  return {
    isMatch,
    probability: clampedProb,
    verdict: classifyPrismBand(isMatch, clampedProb),
    reason: data.reason,
  };
}
