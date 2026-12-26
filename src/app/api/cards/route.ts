import { NextResponse } from "next/server";
import { getAuthenticatedOrganiser } from "@/lib/auth/session";
import { dbQuery } from "@/lib/db/pool";
import { isValidUuid } from "@/lib/safety/gov-id-guard";
import type { CardRecord, CardStatus, LanguageCode } from "@/types/pramaan";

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

function mapCardRow(row: CardRow): CardRecord {
  return {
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
}

export async function GET(request: Request): Promise<NextResponse> {
  const session = await getAuthenticatedOrganiser();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const url = new URL(request.url);
  const eventId = url.searchParams.get("eventId");
  const status = url.searchParams.get("status");
  const validStatuses = new Set<CardStatus>([
    "pending",
    "flagged",
    "valid",
    "expired",
    "revoked",
  ]);

  if (eventId && !isValidUuid(eventId)) {
    return NextResponse.json({ error: "Invalid eventId filter" }, { status: 400 });
  }
  if (status && !validStatuses.has(status as CardStatus)) {
    return NextResponse.json({ error: "Invalid status filter" }, { status: 400 });
  }

  const conditions = ["e.organiser_id = $1"];
  const params: unknown[] = [session.organiserId];

  if (eventId) {
    params.push(eventId);
    conditions.push(`c.event_id = $${params.length}`);
  }
  if (status) {
    params.push(status);
    conditions.push(`c.status = $${params.length}`);
  }

  const result = await dbQuery<CardRow>(
    `SELECT c.id, c.event_id, c.status, c.language_code, c.full_name_en, c.full_name_native,
            c.fields, c.voice_clip_url, c.cloned_voice_id, c.prism_confidence, c.flag_reasons,
            c.approved_by, c.approved_at, c.created_at
     FROM cards c
     INNER JOIN events e ON e.id = c.event_id
     WHERE ${conditions.join(" AND ")}
     ORDER BY c.created_at DESC`,
    params
  );

  return NextResponse.json({
    cards: result.rows.map(mapCardRow),
  });
}
