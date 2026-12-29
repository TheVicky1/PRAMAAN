import { NextResponse } from "next/server";
import { z } from "zod";
import { dbQuery } from "@/lib/db/pool";
import {
  sessionCookieOptions,
  signSessionToken,
  verifyPassword,
} from "@/lib/auth/session";
import { clientIp, giveBackRateLimit } from "@/lib/intake/guards";
import { tooMany } from "@/lib/participant/http";
import { logOut as clearParticipantSession } from "@/lib/participant/session";
import { serverError } from "@/lib/safety/bad-input";

const LoginSchema = z.object({
  email: z.string().trim().email().max(200),
  password: z.string().min(1).max(128),
});

interface OrganiserAuthRow {
  id: string;
  email: string;
  name: string;
  password_hash: string;
  created_at: string;
}

/** Tries one address may make in a minute. People at one event share an address. */
const PER_MINUTE = 30;
/** Wrong passwords allowed for one account in a minute, from any address. */
const WRONG_PER_ACCOUNT = 10;
/** Checked when there is no such account, so the answer takes as long. No password matches it. */
const NO_ACCOUNT = `${"0".repeat(32)}:${"0".repeat(128)}`;

export async function POST(request: Request): Promise<NextResponse> {
  const limited = tooMany(`organiser-login:${clientIp(request)}`, PER_MINUTE);
  if (limited) return limited;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  try {
    const parsed = LoginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid email or password format." },
        { status: 400 }
      );
    }

    const email = parsed.data.email.toLowerCase();
    const account = `organiser-account:${email}`;
    const locked = tooMany(account, WRONG_PER_ACCOUNT);
    if (locked) return locked;

    const result = await dbQuery<OrganiserAuthRow>(
      `SELECT id, email, name, password_hash, created_at
       FROM organisers WHERE email = $1 LIMIT 1`,
      [email]
    );

    const organiser = result.rows[0];
    const matches = verifyPassword(parsed.data.password, organiser?.password_hash ?? NO_ACCOUNT);
    if (!organiser || !matches) {
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    // Only wrong passwords count against the account.
    giveBackRateLimit(account);
    const token = signSessionToken({
      organiserId: organiser.id,
      email: organiser.email,
      name: organiser.name,
    });

    const response = NextResponse.json(
      {
        organiser: {
          id: organiser.id,
          email: organiser.email,
          name: organiser.name,
          createdAt: organiser.created_at,
        },
      },
      { status: 200 }
    );
    response.cookies.set({ ...sessionCookieOptions(), value: token });
    // Clear any participant session in this browser so roles stay strictly separated.
    clearParticipantSession(response);
    return response;
  } catch (err) {
    return serverError("auth-login", err);
  }
}
