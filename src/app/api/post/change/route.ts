import { NextResponse } from "next/server";
import { z } from "zod";
import { apiError, voiceErrorResponse } from "@/lib/intake/voice-http";
import { AboutSchema, readBody, tooMany } from "@/lib/post/http";
import { changePost } from "@/lib/post/writer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const LIMIT_PER_MINUTE = 40;

const text = z.string().max(5000);
const BodySchema = AboutSchema.extend({
  wish: z.string().trim().min(1).max(500),
  post: z.object({ headline: text, detail: text, linkedin: text, whatsapp: text, x: text, instagram: text }),
});

/** Changes a post the way the person asked, such as "make it shorter" or "make it blue". Nothing is stored. */
export async function POST(request: Request): Promise<NextResponse> {
  const body = await readBody(request, BodySchema);
  if ("problem" in body) return body.problem;
  const limited = tooMany(request, "post-change", LIMIT_PER_MINUTE);
  if (limited) return limited;
  try {
    const changed = await changePost(body.data);
    return changed ? NextResponse.json(changed) : apiError(422, "We couldn't make that change. Try saying it another way.", "NO_CHANGE");
  } catch (err) {
    return voiceErrorResponse("post-change", err);
  }
}
