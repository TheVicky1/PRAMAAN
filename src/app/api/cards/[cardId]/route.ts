import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedOrganiser } from "@/lib/auth/session";
import { dbQuery } from "@/lib/db/pool";
import { NO_CONTROL, serverError } from "@/lib/safety/bad-input";
import { isValidUuid } from "@/lib/safety/gov-id-guard";
import type { CardRecord, CardStatus, LanguageCode } from "@/types/pramaan";

const CardActionSchema = z.object({
  action: z.enum(["approve", "revoke", "flag"]),
  reason: z.string().trim().max(300).regex(NO_CONTROL).optional(),
});

interface CardRow {
  id: string;
  event_id: string;
  status: CardStatus;
  language_code: LanguageCode;
  full_name_en: string;
  full_name_native: string;
  fields: Record<string, string>;
  voice_clip_url: string | null;
  cloned_voice_id: string | null;
  prism_confidence: number | null;
  flag_reasons: string[];
  approved_by: string | null;
  approved_at: string | null;
  created_at: string;
}

type Context = { params: Promise<{ cardId: string }> };

/** A database failure is answered as JSON, without the database's own words. */
export async function PATCH(request: Request, context: Context): Promise<NextResponse> {
  try {
    return await changeCard(request, context);
  } catch (err) {
    return serverError("cards", err);
  }
}

async function changeCard(request: Request, context: Context): Promise<NextResponse> {
  const session = await getAuthenticatedOrganiser();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { cardId } = await context.params;
  if (!isValidUuid(cardId)) {
    return NextResponse.json({ error: "Invalid card ID" }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = CardActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid card action", issues: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const ownership = await dbQuery<{ id: string }>(
    `SELECT c.id
     FROM cards c
     INNER JOIN events e ON e.id = c.event_id
     WHERE c.id = $1 AND e.organiser_id = $2
     LIMIT 1`,
    [cardId, session.organiserId]
  );
  if (ownership.rows.length === 0) {
    return NextResponse.json(
      { error: "Card not found or not owned by organiser" },
      { status: 404 }
    );
  }

  const nextStatus: CardStatus =
    parsed.data.action === "approve"
      ? "valid"
      : parsed.data.action === "revoke"
        ? "revoked"
        : "flagged";

  const updated =
    nextStatus === "valid"
      ? await dbQuery<CardRow>(
          `UPDATE cards
           SET status = 'valid', approved_by = $2, approved_at = now()
           WHERE id = $1
           RETURNING *`,
          [cardId, session.organiserId]
        )
      : nextStatus === "flagged" && parsed.data.reason
        ? await dbQuery<CardRow>(
            `UPDATE cards
             SET status = 'flagged',
                 flag_reasons = COALESCE(flag_reasons, '[]'::jsonb) || to_jsonb(ARRAY[$2]::text[])
             WHERE id = $1
             RETURNING *`,
            [cardId, parsed.data.reason]
          )
        : await dbQuery<CardRow>(
            `UPDATE cards SET status = $2 WHERE id = $1 RETURNING *`,
            [cardId, nextStatus]
          );

  const row = updated.rows[0];
  const card: CardRecord = {
    id: row.id,
    eventId: row.event_id,
    status: row.status,
    languageCode: row.language_code,
    fullNameEn: row.full_name_en,
    fullNameNative: row.full_name_native,
    fields: row.fields ?? {},
    voiceClipUrl: row.voice_clip_url,
    clonedVoiceId: row.cloned_voice_id,
    prismConfidence: row.prism_confidence,
    flagReasons: Array.isArray(row.flag_reasons) ? row.flag_reasons : [],
    approvedBy: row.approved_by,
    approvedAt: row.approved_at,
    createdAt: row.created_at,
  };

  return NextResponse.json({ card });
}
