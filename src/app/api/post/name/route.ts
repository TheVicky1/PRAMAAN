import { NextResponse } from "next/server";
import { z } from "zod";
import { LanguageCodeSchema } from "@/lib/intake/voice-http";
import { readBody, tooMany } from "@/lib/post/http";
import { bothScripts } from "@/lib/post/writer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const LIMIT_PER_MINUTE = 40;
const BodySchema = z.object({ name: z.string().trim().min(1).max(80), languageCode: LanguageCodeSchema });

/** A typed name in both scripts. Falls back to the name as it was typed. */
export async function POST(request: Request): Promise<NextResponse> {
  const body = await readBody(request, BodySchema);
  if ("problem" in body) return body.problem;
  const limited = tooMany(request, "post-name", LIMIT_PER_MINUTE);
  if (limited) return limited;
  return NextResponse.json(await bothScripts(body.data.name, body.data.languageCode));
}
