import { NextResponse } from "next/server";
import { z } from "zod";
import { judgeError, parseBody, withJudge } from "@/lib/agnipariksha/judge-http";
import { acceptRespelling, isOurOffer, MAX_RESPELLING_CHARS } from "@/lib/agnipariksha/respell";

export const dynamic = "force-dynamic";

const AcceptSchema = z.object({
  resultId: z.string().uuid(),
  respelling: z.string().min(1).max(MAX_RESPELLING_CHARS),
  offer: z.string().max(100),
});

/** Saves the spelling the owner chose by ear. */
export async function POST(request: Request): Promise<NextResponse> {
  return withJudge(request, "accept", 30, async (volunteerId) => {
    const body = await parseBody(request, AcceptSchema);
    if (!body || !isOurOffer(body.resultId, body.respelling, body.offer)) {
      return judgeError(400, "Choose one of the suggested spellings.", "INVALID_BODY");
    }
    return (await acceptRespelling(volunteerId, body.resultId, body.respelling))
      ? NextResponse.json({ acceptedRespelling: body.respelling })
      : judgeError(409, "This name already has a fix.", "ALREADY_FIXED");
  });
}
