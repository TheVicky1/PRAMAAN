import { NextResponse } from "next/server";
import { getAuthenticatedOrganiser } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export async function GET(): Promise<NextResponse> {
  const session = await getAuthenticatedOrganiser();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  return NextResponse.json({
    organiser: {
      id: session.organiserId,
      email: session.email,
      name: session.name,
    },
  });
}
