import { NextResponse } from "next/server";
import { loadVerifyCard } from "@/lib/events/verify-card";
import { isValidUuid } from "@/lib/safety/gov-id-guard";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ cardId: string }> }
): Promise<NextResponse> {
  const { cardId } = await context.params;
  if (!isValidUuid(cardId)) {
    return NextResponse.json({ error: "Invalid verification ID" }, { status: 400 });
  }

  const card = await loadVerifyCard(cardId);
  return card ? NextResponse.json(card) : NextResponse.json({ error: "Card not found" }, { status: 404 });
}
