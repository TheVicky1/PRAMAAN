export class GovIdBlockedError extends Error {
  readonly matchedTerm: string;

  constructor(matchedTerm: string) {
    super(
      `Government ID lookalike templates are not permitted (matched "${matchedTerm}").`
    );
    this.name = "GovIdBlockedError";
    this.matchedTerm = matchedTerm;
  }
}

const BLOCKED_PATTERNS: Array<{ label: string; regex: RegExp }> = [
  { label: "Aadhaar", regex: /\baadh?a+r\b/i },
  { label: "UIDAI", regex: /\buidai\b/i },
  { label: "PAN Card", regex: /\bpan\s*card\b/i },
  { label: "PAN", regex: /\bpan\s*(no|num|number|id)\b/i },
  { label: "Permanent Account Number", regex: /\bpermanent\s+account\s+number\b/i },
  { label: "Passport", regex: /\bpassport\b/i },
  { label: "Voter ID", regex: /\bvoter\s*(id|card|no|num|number)\b/i },
  { label: "EPIC Card", regex: /\bepic\s*(id|card|number)\b/i },
  { label: "Driving Licence", regex: /\bdriv(ing|er'?s?)\s*licen[cs]e\b/i },
  { label: "Driving Licence", regex: /\b(dl|licen[cs]e)\s*(no|num|number)\b/i },
  { label: "Ration Card", regex: /\bration\s*card\b/i },
  { label: "Government ID", regex: /\b(gov(ernment|t)?|national|state)\s*(id|identity)\s*(card)?\b/i },
];

const COMPACT_BLOCKED: Array<{ label: string; regex: RegExp }> = [
  { label: "Aadhaar", regex: /aadh?a+r/i },
  { label: "UIDAI", regex: /uidai/i },
  { label: "PAN Card", regex: /pancard/i },
  { label: "Passport", regex: /passport/i },
  { label: "Voter ID", regex: /voter(id|card)/i },
  { label: "Driving Licence", regex: /driv(ing|ers?)licen[cs]e/i },
  { label: "Ration Card", regex: /rationcard/i },
  { label: "Government ID", regex: /(government|govt)id/i },
];

function normalizeForScan(input: string): string {
  return input
    .toLowerCase()
    .replace(/[._\-/]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Checks organiser event name/prompt for government ID lookalike requests.
 * Throws `GovIdBlockedError` if any prohibited term is detected.
 */
export function assertNotGovIdLookalike(...inputs: string[]): void {
  const combined = normalizeForScan(inputs.filter(Boolean).join(" "));
  if (!combined) return;

  for (const { label, regex } of BLOCKED_PATTERNS) {
    if (regex.test(combined)) {
      throw new GovIdBlockedError(label);
    }
  }

  const compact = combined.replace(/[^a-z0-9]/g, "");
  for (const { label, regex } of COMPACT_BLOCKED) {
    if (regex.test(compact)) {
      throw new GovIdBlockedError(label);
    }
  }
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isValidUuid(value: string): boolean {
  return UUID_REGEX.test(value);
}
