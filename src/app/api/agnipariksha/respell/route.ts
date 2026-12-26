import { NextResponse } from "next/server";
import { z } from "zod";
import { judgeError, parseBody, withJudge } from "@/lib/agnipariksha/judge-http";
import { MAX_RESPELLING_CHARS, loadRejectedName, suggestRespellings } from "@/lib/agnipariksha/respell";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const RespellSchema = z.object({
  resultId: z.string().uuid(),
  tried: z.array(z.string().max(MAX_RESPELLING_CHARS)).max(15).default([]),
});

/** Other ways to spell a rejected name, each with a clip to listen to. */
export async function POST(request: Request): Promise<NextResponse> {
  return withJudge(request, "respell", 8, async (volunteerId) => {
    const body = await parseBody(request, RespellSchema);
    if (!body) return judgeError(400, "Invalid request.", "INVALID_BODY");
    const name = await loadRejectedName(volunteerId, body.resultId);
    if (!name) return judgeError(404, "This name does not need a fix.", "NOT_FOUND");
    const suggestions = await suggestRespellings(body.resultId, name, body.tried);
    return suggestions.length > 0
      ? NextResponse.json({ suggestions })
      : judgeError(502, "No new spelling was found. Please try again.", "NO_SUGGESTION");
  });
}
