import { NextResponse } from "next/server";
import { dbQuery } from "@/lib/db/pool";
import { isValidUuid } from "@/lib/safety/gov-id-guard";
import type { EventConfig, EventThemeConfig } from "@/types/pramaan";

interface EventRow {
  id: string;
  organiser_id: string;
  name: string;
  prompt: string;
  theme_config: EventThemeConfig;
  logo_url: string | null;
  hashtag: string | null;
  social_handles: string | null;
  created_at: string;
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ eventId: string }> }
): Promise<NextResponse> {
  const { eventId } = await context.params;
  if (!isValidUuid(eventId)) {
    return NextResponse.json({ error: "Invalid event ID" }, { status: 400 });
  }

  const result = await dbQuery<EventRow>(
    `SELECT id, organiser_id, name, prompt, theme_config, logo_url, hashtag, social_handles, created_at
     FROM events WHERE id = $1 LIMIT 1`,
    [eventId]
  );

  const row = result.rows[0];
  if (!row) {
    return NextResponse.json({ error: "Event not found" }, { status: 404 });
  }

  const event: EventConfig = {
    id: row.id,
    organiserId: row.organiser_id,
    name: row.name,
    prompt: row.prompt,
    themeConfig: row.theme_config,
    logoUrl: row.logo_url,
    hashtag: row.hashtag,
    socialHandles: row.social_handles,
    createdAt: row.created_at,
  };

  return NextResponse.json({ event });
}
