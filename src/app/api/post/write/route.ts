import { NextResponse } from "next/server";
import { z } from "zod";
import { apiError, voiceErrorResponse } from "@/lib/intake/voice-http";
import { AboutSchema, readBody, tooMany } from "@/lib/post/http";
import { ANGLES } from "@/lib/post/posts";
import { writePost } from "@/lib/post/writer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** A visit uses four at a time, and a whole hall can share one address. */
const LIMIT_PER_MINUTE = 80;

const BodySchema = AboutSchema.extend({ angle: z.enum(ANGLES) });

/** Writes one post in one style from what the person said. Nothing is stored. */
export async function POST(request: Request): Promise<NextResponse> {
  const body = await readBody(request, BodySchema);
  if ("problem" in body) return body.problem;
  const limited = tooMany(request, "post-write", LIMIT_PER_MINUTE);
  if (limited) return limited;
  try {
    const post = await writePost(body.data);
    return post ? NextResponse.json({ post }) : apiError(502, "Sarvam could not write this one. Please try again.", "NO_POST");
  } catch (err) {
    return voiceErrorResponse("post-write", err);
  }
}
