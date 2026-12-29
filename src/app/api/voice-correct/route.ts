import { NextResponse } from "next/server";
import { z } from "zod";
import { LanguageCodeSchema, apiError, parseVoiceForm, voiceErrorResponse } from "@/lib/intake/voice-http";
import { EditsSchema, applyEdits } from "@/lib/intake/confirm";
import { readDraft, type DraftPayload } from "@/lib/intake/draft-token";
import { runVoiceCorrect } from "@/lib/intake/voice-pipeline";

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

    // A signed draft is used as it is. A plain one can be corrected, but not saved afterwards.
    const token = parsed.form.get("draftToken");
    let signed: DraftPayload | null = null;
    if (token !== null) {
      signed = readDraft(String(token));
      if (!signed || signed.eventId !== parsed.eventId) {
        return apiError(400, "This badge has expired. Please start again.", "DRAFT_EXPIRED");
      }
      // What the holder typed counts first, so speech corrects the badge they are looking at.
      let typed: unknown = null;
      try {
        typed = JSON.parse(String(parsed.form.get("edits") ?? "{}"));
      } catch {
        // Left as null, which the check below refuses.
      }
      const edits = EditsSchema.safeParse(typed);
      if (!edits.success) return apiError(400, "The typed changes are not valid.", "BAD_EDITS");
      signed = applyEdits(signed, edits.data);
    }

    let draftJson: unknown = signed?.draft;
    if (!signed) {
      try {
        draftJson = JSON.parse(String(parsed.form.get("cardDraft") ?? ""));
      } catch {
        return apiError(400, "cardDraft must be a JSON string.", "BAD_CARD_DRAFT");
      }
    }
    const draft = CardDraftSchema.safeParse(draftJson);
    if (!draft.success) {
      return apiError(400, "cardDraft does not match the draft shape.", "BAD_CARD_DRAFT");
    }
    if (draft.data.languageCode !== parsed.languageCode) {
      return apiError(400, "languageCode must match cardDraft.languageCode.", "LANGUAGE_MISMATCH");
    }

    const body = await runVoiceCorrect({
      audio: parsed.audio,
      eventId: parsed.eventId,
      languageCode: parsed.languageCode,
      draft: draft.data,
      signed,
      audioLater: parsed.form.get("audioLater") === "1",
    });
    return NextResponse.json(body);
  } catch (err) {
    return voiceErrorResponse(ROUTE, err);
  }
}
