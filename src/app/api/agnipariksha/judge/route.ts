import { NextResponse } from "next/server";
import { z } from "zod";
import { saveVerdict } from "@/lib/agnipariksha/judge";
import { judgeError, parseBody, withJudge } from "@/lib/agnipariksha/judge-http";

export const dynamic = "force-dynamic";

const VerdictSchema = z.object({ resultId: z.string().uuid(), passed: z.boolean() });

/** The owner's answer for one clip: "That is my name" or "Needs fix". */
export async function POST(request: Request): Promise<NextResponse> {
  return withJudge(request, "judge", 60, async (volunteerId) => {
    const body = await parseBody(request, VerdictSchema);
    if (!body) return judgeError(400, "Invalid answer.", "INVALID_BODY");
    return (await saveVerdict(volunteerId, body.resultId, body.passed))
      ? NextResponse.json({ ownerPassed: body.passed })
      : judgeError(404, "This name cannot be changed.", "NOT_FOUND");
  });
}
