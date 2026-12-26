import { dbQuery } from "@/lib/db/pool";
import type { CardStatus, LanguageCode } from "@/types/pramaan";

export interface HelpdeskStatus {
  cardId: string;
  status: CardStatus;
  approved: boolean;
  eventName: string;
  languageCode: LanguageCode;
  /** Answer to "Is my card approved?" */
  approvalAnswer: string;
  /** Answer to "Where do I collect my badge?" */
  pickupAnswer: string;
}

// "flagged" is an internal review note, so people hear the same as "pending".
const APPROVAL_ANSWERS: Record<CardStatus, string> = {
  pending: "Not yet. The organiser is still checking your card.",
  flagged: "Not yet. The organiser is still checking your card.",
  valid: "Yes. Your card is approved.",
  expired: "Your card was approved, but it has expired.",
  revoked: "No. The organiser has cancelled this card.",
};

/** Events do not store a collection place, so this never names one. */
export function pickupAnswer(status: CardStatus, eventName: string): string {
  if (status === "valid") {
    return `Your badge is ready to collect. The collection place is not saved here, so please ask the ${eventName} organiser where to go.`;
  }
  if (status === "pending" || status === "flagged") {
    return "You can collect your badge after the organiser approves your card.";
  }
  return `This card cannot be used to collect a badge. Please ask the ${eventName} organiser.`;
}

/** Card status for the help desk. It leaves out the name and all card fields. */
export async function loadHelpdeskStatus(cardId: string): Promise<HelpdeskStatus | null> {
  const result = await dbQuery<{
    status: CardStatus;
    event_name: string;
    language_code: LanguageCode;
  }>(
    `SELECT c.status, e.name AS event_name, c.language_code
     FROM cards c
     INNER JOIN events e ON e.id = c.event_id
     WHERE c.id = $1
     LIMIT 1`,
    [cardId]
  );
  const row = result.rows[0];
  if (!row) return null;
  return {
    cardId,
    status: row.status,
    approved: row.status === "valid",
    eventName: row.event_name,
    languageCode: row.language_code,
    approvalAnswer: APPROVAL_ANSWERS[row.status],
    pickupAnswer: pickupAnswer(row.status, row.event_name),
  };
}
