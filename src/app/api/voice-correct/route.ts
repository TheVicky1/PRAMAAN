import { NextResponse } from "next/server";
import { z } from "zod";
import { openDraft } from "@/lib/intake/draft-token";
import { LanguageCodeSchema, apiError, parseVoiceForm, voiceErrorResponse } from "@/lib/intake/voice-http";
import { runVoiceCorrect, type CardDraft } from "@/lib/intake/voice-pipeline";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ROUTE = "voice-correct";
const LIMIT_PER_MINUTE = 30;

const CardDraftSchema = z.object({
  languageCode: LanguageCodeSchema,
  fullNameEn: z.string().trim().max(120),
  fullNameNative: z.string().trim().max(200),
  fields: z
    .record(z.string().trim().min(1).max(60), z.string().trim().max(200))
    .refine((fields) => Object.keys(fields).length <= 12, "Too many fields"),
});

export async function POST(request: Request): Promise<NextResponse> {
  try {
    const parsed = await parseVoiceForm(request, ROUTE, LIMIT_PER_MINUTE);
    if (!parsed.ok) return parsed.response;

    // The signed draft wins. A plain `cardDraft` still works, but can't be saved later.
    const token = parsed.form.get("draftToken");
    let draft: CardDraft;
    if (token !== null) {
      const signed = openDraft(String(token));
      if (!signed || signed.eventId !== parsed.eventId) {
        return apiError(400, "This card is too old to correct. Please record again.", "BAD_DRAFT_TOKEN");
      }
      draft = signed.draft;
    } else {
      let draftJson: unknown;
      try {
        draftJson = JSON.parse(String(parsed.form.get("cardDraft") ?? ""));
      } catch {
        return apiError(400, "cardDraft must be a JSON string.", "BAD_CARD_DRAFT");
      }
      const checked = CardDraftSchema.safeParse(draftJson);
      if (!checked.success) {
        return apiError(400, "cardDraft does not match the draft shape.", "BAD_CARD_DRAFT");
      }
      draft = checked.data;
    }
    if (draft.languageCode !== parsed.languageCode) {
      return apiError(400, "languageCode must match the draft's language.", "LANGUAGE_MISMATCH");
    }

    const body = await runVoiceCorrect({
      audio: parsed.audio,
      eventId: parsed.eventId,
      languageCode: parsed.languageCode,
      draft,
      signed: token !== null,
    });
    return NextResponse.json(body);
  } catch (err) {
    return voiceErrorResponse(ROUTE, err);
  }
}
