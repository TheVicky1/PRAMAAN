import { NextResponse } from "next/server";
import { loadStats } from "@/lib/agnipariksha/stats";

export const dynamic = "force-dynamic";

/** Public. Totals cover everyone; examples only people who agreed to be named. */
export async function GET(): Promise<NextResponse> {
  try {
    return NextResponse.json(await loadStats());
  } catch (error) {
    console.error("Agnipariksha stats failed:", error);
    return NextResponse.json(
      { error: "The scores cannot be loaded right now.", code: "STATS_UNAVAILABLE" },
      { status: 503 }
    );
  }
}
