import type { CardRecord } from "@/types/pramaan";
import type { CardAction } from "./organiser-api";

export const QUEUES = [
  { id: "flagged", label: "Flagged", empty: "Nothing is flagged. Cards land here when a name or detail needs a person to check it." },
  { id: "pending", label: "Pending", empty: "No cards are waiting for approval." },
  { id: "valid", label: "Valid", empty: "No cards approved yet." },
  { id: "revoked", label: "Revoked", empty: "No cards have been revoked." },
] as const;
export type QueueId = (typeof QUEUES)[number]["id"];

export function groupCards(cards: CardRecord[]): Record<QueueId, CardRecord[]> {
  const groups: Record<QueueId, CardRecord[]> = { flagged: [], pending: [], valid: [], revoked: [] };
  // Expired cards have no tab of their own; like revoked ones, they no longer work at the gate.
  for (const card of cards) groups[card.status === "expired" ? "revoked" : card.status].push(card);
  return groups;
}

/** The tab to open first. Chosen once: switching later would put another card under the cursor. */
export function firstQueue(cards: CardRecord[]): QueueId {
  return cards.some(({ status }) => status === "flagged") ? "flagged" : "pending";
}

/** Takes fresh data but keeps rows where they are, with new cards at the end. */
export function mergeCards(shown: CardRecord[], latest: CardRecord[]): CardRecord[] {
  const byId = new Map(latest.map((card) => [card.id, card]));
  const kept = shown.flatMap(({ id }) => byId.get(id) ?? []);
  const known = new Set(kept.map(({ id }) => id));
  return [...kept, ...latest.filter(({ id }) => !known.has(id))];
}

export const ACTIONS: Record<QueueId, { action: CardAction; label: string }[]> = {
  flagged: [{ action: "approve", label: "Approve" }, { action: "revoke", label: "Revoke" }],
  pending: [{ action: "approve", label: "Approve" }, { action: "revoke", label: "Revoke" }],
  valid: [{ action: "revoke", label: "Revoke" }],
  revoked: [{ action: "approve", label: "Approve again" }],
};

export type MatchTone = "good" | "check" | "bad" | "none";

/** Prism's spoken-against-document score in words. Same bands as classifyPrismBand in lib/sarvam/prism. */
export function describeMatch(probability: number | null): { label: string; tone: MatchTone } {
  if (probability === null) return { label: "Not compared", tone: "none" };
  // Rounded down, so a score just under a band never reads as if it reached it.
  const percent = `${Math.floor(probability * 100 + 1e-9)}%`;
  if (probability >= 0.8) return { label: `Names match, ${percent}`, tone: "good" };
  if (probability >= 0.4) return { label: `Names may differ, ${percent}`, tone: "check" };
  return { label: `Names differ, ${percent}`, tone: "bad" };
}
