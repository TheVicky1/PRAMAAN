import type { NextResponse } from "next/server";
import { fromAnotherSite, personal } from "@/lib/participant/http";
import { logOut } from "@/lib/participant/session";

export async function POST(request: Request): Promise<NextResponse> {
  const refused = fromAnotherSite(request);
  if (refused) return refused;
  const response = personal({ ok: true });
  logOut(response);
  return response;
}
