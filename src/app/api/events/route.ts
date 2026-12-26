import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedOrganiser } from "@/lib/auth/session";
import { dbQuery } from "@/lib/db/pool";
import {
  GovIdBlockedError,
  assertNotGovIdLookalike,
} from "@/lib/safety/gov-id-guard";
import { chatComplete } from "@/lib/sarvam";
import type { EventConfig, EventThemeConfig } from "@/types/pramaan";

const CreateEventSchema = z.object({
  name: z.string().trim().min(2).max(120),
  prompt: z.string().trim().min(5).max(500),
  logoUrl: z.string().trim().url().max(500).nullable().optional(),
  hashtag: z.string().trim().max(80).nullable().optional(),
  socialHandles: z.string().trim().max(200).nullable().optional(),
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

const DEFAULT_THEME: EventThemeConfig = {
  primaryColor: "#1d4ed8",
  accentColor: "#f59e0b",
  badgeStyle: "modern",
  fields: ["name", "college", "role"],
};

async function generateThemeFromPrompt(
  prompt: string
): Promise<EventThemeConfig> {
  if (!process.env.SARVAM_API_KEY?.trim()) {
    return DEFAULT_THEME;
  }

  try {
    const raw = await chatComplete({
      messages: [
        {
          role: "system",
          content:
            'Convert the badge description into ONLY valid JSON with keys: primaryColor (hex), accentColor (hex), badgeStyle ("minimal"|"modern"|"classic"), fields (string[] of 2-6 short field names).',
        },
        { role: "user", content: prompt },
      ],
      temperature: 0.1,
      maxTokens: 256,
    });

    const match = raw.match(/\{[\s\S]*\}/);
    if (!match) return DEFAULT_THEME;
    const parsed = JSON.parse(match[0]) as Partial<EventThemeConfig>;

    const validStyle =
      parsed.badgeStyle === "minimal" ||
      parsed.badgeStyle === "modern" ||
      parsed.badgeStyle === "classic"
        ? parsed.badgeStyle
        : DEFAULT_THEME.badgeStyle;

    return {
      primaryColor:
        typeof parsed.primaryColor === "string" &&
        /^#[0-9a-f]{6}$/i.test(parsed.primaryColor)
          ? parsed.primaryColor
          : DEFAULT_THEME.primaryColor,
      accentColor:
        typeof parsed.accentColor === "string" &&
        /^#[0-9a-f]{6}$/i.test(parsed.accentColor)
          ? parsed.accentColor
          : DEFAULT_THEME.accentColor,
      badgeStyle: validStyle,
      fields:
        Array.isArray(parsed.fields) && parsed.fields.length > 0
          ? parsed.fields.slice(0, 6).map((f) => String(f).trim()).filter(Boolean)
          : DEFAULT_THEME.fields,
    };
  } catch {
    return DEFAULT_THEME;
  }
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

    assertNotGovIdLookalike(parsed.data.name, parsed.data.prompt);

    const themeConfig = await generateThemeFromPrompt(parsed.data.prompt);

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
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create event" },
      { status: 500 }
    );
  }
}
