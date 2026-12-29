import { z } from "zod";
import { NO_CONTROL } from "@/lib/safety/bad-input";
import { chatComplete } from "@/lib/sarvam";
import { SUPPORTED_LANGUAGES, type EventThemeConfig, type LanguageCode } from "@/types/pramaan";
import { safeLayout } from "./layout-safety";
import { LogoSchema } from "./logo";

const MAX_FIELDS = 6;
const MAX_FIELD_LENGTH = 40;
const HEX_COLOR = /^#[0-9a-f]{6}$/i;
const BADGE_STYLES = [
  "minimal",
  "modern",
  "classic",
  "woven",
  "arch",
  "bold",
  "naam",
  "stub",
  "editorial",
  "kaarigari",
  "roleblock",
  "generative",
  "terminal",
  "sticker",
  "diagonal",
  "pass",
] as const;
const LANGUAGE_CODES = SUPPORTED_LANGUAGES.map(({ code }) => code) as [LanguageCode, ...LanguageCode[]];

const BadgeElementLayoutSchema = z.object({
  x: z.number().finite().min(-180).max(180).optional(),
  y: z.number().finite().min(-240).max(240).optional(),
  text: z.string().trim().max(120).regex(NO_CONTROL).optional(),
  hidden: z.boolean().optional(),
});

const ShareConfigSchema = z.object({
  linkedin: z.boolean(),
  x: z.boolean(),
  postMessage: z.string().trim().max(500).regex(NO_CONTROL).optional(),
});

export const ThemeSchema = z.object({
  primaryColor: z.string().regex(HEX_COLOR),
  accentColor: z.string().regex(HEX_COLOR),
  badgeStyle: z.enum(BADGE_STYLES),
  fields: z.array(z.string().trim().min(1).max(MAX_FIELD_LENGTH).regex(NO_CONTROL)).min(1).max(MAX_FIELDS),
  language: z.enum(LANGUAGE_CODES).optional(),
  hostName: z.string().trim().min(1).max(80).regex(NO_CONTROL).optional(),
  layout: z
    .record(z.string().min(1).max(60).regex(NO_CONTROL), BadgeElementLayoutSchema)
    .refine((obj) => Object.keys(obj).length <= 20, "Too many layout entries")
    .transform(safeLayout)
    .optional(),
  partnerLogos: z.array(LogoSchema).max(6).optional(),
  shareConfig: ShareConfigSchema.optional(),
});

export const DEFAULT_THEME: EventThemeConfig = {
  primaryColor: "#1d4ed8",
  accentColor: "#f59e0b",
  badgeStyle: "modern",
  fields: ["name", "college", "role"],
};

export interface GeneratedTheme {
  themeConfig: EventThemeConfig;
  /** False when the AI could not be used and this is the standard theme. */
  generated: boolean;
}

const STANDARD: GeneratedTheme = { themeConfig: DEFAULT_THEME, generated: false };

function color(value: unknown, fallback: string): string {
  return typeof value === "string" && HEX_COLOR.test(value) ? value : fallback;
}

/** Turns a one-line badge description into a theme. Never throws. */
export async function generateTheme(prompt: string): Promise<GeneratedTheme> {
  if (!process.env.SARVAM_API_KEY?.trim()) {
    return STANDARD;
  }

  try {
    const raw = await chatComplete({
      messages: [
        {
          role: "system",
          content:
            `Convert the badge description into ONLY valid JSON with keys: primaryColor (hex), accentColor (hex), badgeStyle (${BADGE_STYLES.map((style) => `"${style}"`).join("|")}), fields (string[] of 2-6 short field names).`,
        },
        { role: "user", content: prompt },
      ],
      temperature: 0.1,
      maxTokens: 256,
    });

    const match = raw.match(/\{[\s\S]*\}/);
    if (!match) return STANDARD;
    const parsed = JSON.parse(match[0]) as Partial<EventThemeConfig>;

    const fields = Array.isArray(parsed.fields)
      ? parsed.fields
          .map((field) => String(field).trim().slice(0, MAX_FIELD_LENGTH).trim())
          .filter(Boolean)
          .slice(0, MAX_FIELDS)
      : [];

    return {
      themeConfig: {
        primaryColor: color(parsed.primaryColor, DEFAULT_THEME.primaryColor),
        accentColor: color(parsed.accentColor, DEFAULT_THEME.accentColor),
        badgeStyle:
          BADGE_STYLES.find((style) => style === parsed.badgeStyle) ?? DEFAULT_THEME.badgeStyle,
        fields: fields.length > 0 ? fields : DEFAULT_THEME.fields,
      },
      generated: true,
    };
  } catch {
    return STANDARD;
  }
}
