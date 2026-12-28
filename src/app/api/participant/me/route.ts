import type { NextResponse } from "next/server";
import { notLoggedIn, personal } from "@/lib/participant/http";
import { currentParticipant } from "@/lib/participant/session";

export const dynamic = "force-dynamic";

export async function GET(): Promise<NextResponse> {
  const participant = await currentParticipant();
  return participant ? personal({ participant }) : notLoggedIn();
}
