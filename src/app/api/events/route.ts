import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedOrganiser } from "@/lib/auth/session";
import { dbQuery } from "@/lib/db/pool";
import { LogoSchema } from "@/lib/events/logo";
import { layoutTexts } from "@/lib/events/layout-safety";
import { ThemeSchema, generateTheme } from "@/lib/events/theme";
import { NO_CONTROL, NO_CONTROL_BUT_LINES, serverError } from "@/lib/safety/bad-input";
import {
  GovIdBlockedError,
  assertNotGovIdLookalike,
} from "@/lib/safety/gov-id-guard";
import type { EventConfig, EventThemeConfig } from "@/types/pramaan";

const CreateEventSchema = z.object({
  name: z.string().trim().min(2).max(120).regex(NO_CONTROL),
  prompt: z.string().trim().min(5).max(500).regex(NO_CONTROL_BUT_LINES),
  logoUrl: LogoSchema.nullable().optional(),
  hashtag: z.string().trim().max(80).regex(NO_CONTROL).nullable().optional(),
  socialHandles: z.string().trim().max(200).regex(NO_CONTROL).nullable().optional(),
  /** The theme the organiser saw in the preview. Generated from the prompt when missing. */
  themeConfig: ThemeSchema.optional(),
});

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

function mapEventRow(row: EventRow): EventConfig {
  return {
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
}

export async function GET(): Promise<NextResponse> {
  const session = await getAuthenticatedOrganiser();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const result = await dbQuery<EventRow>(
    `SELECT id, organiser_id, name, prompt, theme_config, logo_url, hashtag, social_handles, created_at
     FROM events WHERE organiser_id = $1 ORDER BY created_at DESC`,
    [session.organiserId]
  );

  return NextResponse.json({
    events: result.rows.map(mapEventRow),
  });
}

export async function POST(request: Request): Promise<NextResponse> {
  const session = await getAuthenticatedOrganiser();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  try {
    const parsed = CreateEventSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid event input", issues: parsed.error.flatten() },
        { status: 400 }
      );
    }

    // Checked first so a blocked request never reaches the AI.
    assertNotGovIdLookalike(parsed.data.name, parsed.data.prompt);

    const themeConfig =
      parsed.data.themeConfig ?? (await generateTheme(parsed.data.prompt)).themeConfig;
    assertNotGovIdLookalike(
      parsed.data.name,
      parsed.data.prompt,
      themeConfig.hostName ?? "",
      ...themeConfig.fields,
      ...layoutTexts(themeConfig.layout)
    );

    const result = await dbQuery<EventRow>(
      `INSERT INTO events (organiser_id, name, prompt, theme_config, logo_url, hashtag, social_handles)
       VALUES ($1, $2, $3, $4::jsonb, $5, $6, $7)
       RETURNING id, organiser_id, name, prompt, theme_config, logo_url, hashtag, social_handles, created_at`,
      [
        session.organiserId,
        parsed.data.name,
        parsed.data.prompt,
        JSON.stringify(themeConfig),
        parsed.data.logoUrl ?? null,
        parsed.data.hashtag ?? null,
        parsed.data.socialHandles ?? null,
      ]
    );

    return NextResponse.json(
      { event: mapEventRow(result.rows[0]) },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof GovIdBlockedError) {
      return NextResponse.json(
        { error: err.message, code: "GOV_ID_BLOCKED" },
        { status: 400 }
      );
    }
    return serverError("events", err);
  }
}
