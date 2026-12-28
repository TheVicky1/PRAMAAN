import { SarvamApiError, sarvamFetchJson, type SarvamRequestOptions } from "./client";

export type PrismVerdict = "auto_match" | "needs_review" | "mismatch";

export interface PrismMatchResult {
  isMatch: boolean;
  probability: number;
  verdict: PrismVerdict;
  reason?: string;
}

interface PrismApiResponse {
  answers?: Record<string, { type?: string; noul?: number }>;
}

const PRISM_ENDPOINT = "/v2/systemone";
const QUESTION_KEY = "same_person";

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

/** Names go into the `state` text one per line, so they must stay on one line. */
function oneLine(value: string): string {
  return value.replace(/[\u0000-\u001f\u007f]+/g, " ").trim().slice(0, 200);
}

/**
 * Asks Sarvam Prism (`/v2/systemone`) whether a spoken name and a document
 * name are the same person's name. Prism answers a `noul` question with one
 * number, the probability of "yes". That number is returned (limited to 0..1);
 * if Prism gives none this throws, so a missing answer is never read as a
 * match. Prism gives no reason text, so `reason` is not set.
 */
export async function verifyMatchWithPrism(params: {
  spokenName: string;
  documentName: string;
  context?: string;
}): Promise<PrismMatchResult> {
  const stateLines = [
    `Spoken name: ${oneLine(params.spokenName)}`,
    `Name on document: ${oneLine(params.documentName)}`,
  ];
  if (params.context?.trim()) {
    stateLines.push(`Context: ${oneLine(params.context)}`);
  }

  const data = await sarvamFetchJson<PrismApiResponse>(PRISM_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "sarvam-prism",
      state: stateLines.join("\n"),
      questions: {
        [QUESTION_KEY]: {
          type: "noul",
          instructions:
            "Are the spoken name and the name on the document the same person's name, allowing for spelling variants of Indian names?",
        },
      },
    }),
  });

  const noul = data?.answers?.[QUESTION_KEY]?.noul;
  if (typeof noul !== "number" || !Number.isFinite(noul)) {
    throw new SarvamApiError("Prism returned no probability.", 502, PRISM_ENDPOINT);
  }
  const probability = Math.max(0, Math.min(1, noul));
  const isMatch = probability >= 0.5;

  return {
    isMatch,
    probability,
    verdict: classifyPrismBand(isMatch, probability),
  };
}

/**
 * Asks Prism several yes/no questions about one text and returns the
 * probability of "yes" for each. Throws if any answer is missing.
 */
export async function askPrism(
  state: string,
  questions: Record<string, string>,
  request?: SarvamRequestOptions
): Promise<Record<string, number>> {
  const data = await sarvamFetchJson<PrismApiResponse>(
    PRISM_ENDPOINT,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "sarvam-prism",
        state,
        questions: Object.fromEntries(
          Object.entries(questions).map(([key, instructions]) => [key, { type: "noul", instructions }])
        ),
      }),
    },
    request
  );
  return Object.fromEntries(
    Object.keys(questions).map((key) => {
      const noul = data?.answers?.[key]?.noul;
      if (typeof noul !== "number" || !Number.isFinite(noul)) {
        throw new SarvamApiError("Prism returned no probability.", 502, PRISM_ENDPOINT);
      }
      return [key, Math.max(0, Math.min(1, noul))];
    })
  );
}
