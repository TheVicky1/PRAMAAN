import type { NextResponse } from "next/server";
import { z } from "zod";
import { apiError } from "@/lib/intake/voice-http";
import { claimCard, listCards } from "@/lib/participant/cards";
import { readClaim } from "@/lib/participant/claim";
import { notLoggedIn, personal, readInput, serverError } from "@/lib/participant/http";
import { currentParticipant } from "@/lib/participant/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ClaimSchema = z.object({ claimToken: z.string({ message: "Send the claimToken of the badge." }).min(1).max(2000) });

export async function GET(): Promise<NextResponse> {
  const participant = await currentParticipant();
  if (!participant) return notLoggedIn();
  try {
    return personal({ cards: await listCards(participant.id) });
  } catch (error) {
    return serverError("cards", error);
  }
}

/** Saves a badge to the account. Only the claim token counts, never a card ID. */
export async function POST(request: Request): Promise<NextResponse> {
  const participant = await currentParticipant();
  if (!participant) return notLoggedIn();
  const { data, failed } = await readInput(request, ClaimSchema, { name: "participant-claim", perMinute: 60 });
  if (failed) return failed;

  const cardId = readClaim(data.claimToken);
  if (!cardId) return apiError(400, "This badge can't be added. Its link has expired or is not valid.", "CLAIM_INVALID");
  try {
    const result = await claimCard(cardId, participant.id);
    if (result === "taken") return apiError(409, "This badge is already in another account.", "CARD_TAKEN");
    if (result === "missing") return apiError(404, "This badge no longer exists.", "CARD_NOT_FOUND");
    return personal({ cardId });
  } catch (error) {
    // The account was removed while its cookie was still good.
    if ((error as { code?: string }).code === "23503") return notLoggedIn();
    return serverError("claim", error);
  }
}
