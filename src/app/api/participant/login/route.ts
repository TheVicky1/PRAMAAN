import type { NextResponse } from "next/server";
import { z } from "zod";
import { verifyPassword } from "@/lib/auth/session";
import { dbQuery } from "@/lib/db/pool";
import { giveBackRateLimit } from "@/lib/intake/guards";
import { apiError } from "@/lib/intake/voice-http";
import { personal, readInput, serverError, tooMany } from "@/lib/participant/http";
import { logIn, type Participant } from "@/lib/participant/session";

export const runtime = "nodejs";

const EMAIL = "Enter a valid email address.";
const PASSWORD = "Enter your password.";
const LoginSchema = z.object({
  email: z.string({ message: EMAIL }).trim().toLowerCase().email(EMAIL).max(200, EMAIL),
  password: z.string({ message: PASSWORD }).min(1, PASSWORD).max(128, PASSWORD),
});

/** Wrong passwords allowed for one account in a minute, from any address. */
const WRONG_PER_ACCOUNT = 10;
/** Checked when there is no such account, so the answer takes as long. No password matches it. */
const NO_ACCOUNT = `${"0".repeat(32)}:${"0".repeat(128)}`;

export async function POST(request: Request): Promise<NextResponse> {
  const { data, failed } = await readInput(request, LoginSchema, { name: "participant-login", perMinute: 30 });
  if (failed) return failed;
  const account = `participant-account:${data.email}`;
  const locked = tooMany(account, WRONG_PER_ACCOUNT);
  if (locked) return locked;
  try {
    const { rows } = await dbQuery<Participant & { password_hash: string }>(
      "SELECT id, email, name, password_hash FROM participants WHERE email = $1",
      [data.email]
    );
    const found = rows[0];
    const matches = verifyPassword(data.password, found?.password_hash ?? NO_ACCOUNT);
    if (!found || !matches) return apiError(401, "Wrong email or password.", "WRONG_LOGIN");
    giveBackRateLimit(account);
    const participant: Participant = { id: found.id, email: found.email, name: found.name };
    const response = personal({ participant });
    logIn(response, participant);
    return response;
  } catch (error) {
    return serverError("login", error);
  }
}
