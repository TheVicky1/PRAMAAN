import { NextResponse } from "next/server";
import { loadClip } from "@/lib/agnipariksha/judge";
import { judgeError, withJudge } from "@/lib/agnipariksha/judge-http";
import { isValidUuid } from "@/lib/safety/gov-id-guard";

export const dynamic = "force-dynamic";

/** The Say clip, for its owner only. */
export async function GET(
  request: Request,
  context: { params: Promise<{ resultId: string }> }
): Promise<NextResponse> {
  return withJudge(request, "audio", 120, async (volunteerId) => {
    const { resultId } = await context.params;
    const clip = isValidUuid(resultId) ? await loadClip(volunteerId, resultId) : null;
    if (!clip) return judgeError(404, "Clip not found.", "NOT_FOUND");
    return new NextResponse(new Uint8Array(clip.data), {
      headers: { "Content-Type": clip.mime, "Cache-Control": "private, no-store" },
    });
  });
}
