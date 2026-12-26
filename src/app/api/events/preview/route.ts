import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedOrganiser } from "@/lib/auth/session";
import { generateTheme } from "@/lib/events/theme";
import { checkRateLimit } from "@/lib/intake/guards";
import { GovIdBlockedError, assertNotGovIdLookalike } from "@/lib/safety/gov-id-guard";

const PreviewSchema = z.object({
  name: z.string().trim().max(120).default(""),
  prompt: z.string().trim().min(5).max(500),
});

const RATE_LIMIT = 10;
const RATE_WINDOW_MS = 60 * 1000;

/** Generates a badge theme from a description without saving anything. */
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

  const parsed = PreviewSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Describe the badge in 5 to 500 characters." },
      { status: 400 }
    );
  }

  const { name, prompt } = parsed.data;
  try {
    assertNotGovIdLookalike(name, prompt);

    // Each preview is a paid model call.
    const limit = checkRateLimit(`theme-preview:${session.organiserId}`, RATE_LIMIT, RATE_WINDOW_MS);
    if (!limit.ok) {
      return NextResponse.json(
        { error: "Too many previews. Try again in a minute.", code: "RATE_LIMITED" },
        { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } }
      );
    }

    const theme = await generateTheme(prompt);
    // The AI can name a field "Aadhaar number" even when the prompt avoids the word.
    assertNotGovIdLookalike(name, prompt, ...theme.themeConfig.fields);
    return NextResponse.json(theme);
  } catch (err) {
    if (err instanceof GovIdBlockedError) {
      return NextResponse.json({ error: err.message, code: "GOV_ID_BLOCKED" }, { status: 400 });
    }
    throw err;
  }
}
