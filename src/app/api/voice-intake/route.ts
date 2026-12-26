import { NextResponse } from "next/server";
import { parseVoiceForm, voiceErrorResponse } from "@/lib/intake/voice-http";
import { runVoiceIntake } from "@/lib/intake/voice-pipeline";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ROUTE = "voice-intake";
const LIMIT_PER_MINUTE = 20;

export async function POST(request: Request): Promise<NextResponse> {
  const parsed = await parseVoiceForm(request, ROUTE, LIMIT_PER_MINUTE);
  if (!parsed.ok) return parsed.response;

  try {
    const body = await runVoiceIntake({
      audio: parsed.audio,
      eventId: parsed.eventId,
      languageCode: parsed.languageCode,
    });
    return NextResponse.json(body);
  } catch (err) {
    return voiceErrorResponse(ROUTE, err);
  }
}
