import { NextResponse } from "next/server";
import { z } from "zod";
import { dbQuery } from "@/lib/db/pool";
import {
  hashPassword,
  sessionCookieOptions,
  signSessionToken,
} from "@/lib/auth/session";
import { clientIp } from "@/lib/intake/guards";
import { tooMany } from "@/lib/participant/http";
import { logOut as clearParticipantSession } from "@/lib/participant/session";
import { NO_CONTROL, serverError } from "@/lib/safety/bad-input";

const RegisterSchema = z.object({
  email: z.string().trim().email().max(200),
  name: z.string().trim().min(2).max(120).regex(NO_CONTROL),
  password: z.string().min(8).max(128),
});

interface OrganiserRow {
  id: string;
  email: string;
  name: string;
  created_at: string;
}

/** New accounts one address may ask for in a minute. */
const PER_MINUTE = 20;

export async function POST(request: Request): Promise<NextResponse> {
  const limited = tooMany(`organiser-register:${clientIp(request)}`, PER_MINUTE);
  if (limited) return limited;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  try {
    const parsed = RegisterSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid registration input", issues: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const email = parsed.data.email.toLowerCase();
    const existing = await dbQuery<{ id: string }>(
      "SELECT id FROM organisers WHERE email = $1 LIMIT 1",
      [email]
    );
    if (existing.rows.length > 0) {
      return NextResponse.json(
        { error: "An organiser with this email already exists." },
        { status: 409 }
      );
    }

    const passwordHash = hashPassword(parsed.data.password);
    const result = await dbQuery<OrganiserRow>(
      `INSERT INTO organisers (email, name, password_hash)
       VALUES ($1, $2, $3)
       RETURNING id, email, name, created_at`,
      [email, parsed.data.name, passwordHash]
    );

    const organiser = result.rows[0];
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
      { status: 201 }
    );
    response.cookies.set({ ...sessionCookieOptions(), value: token });
    // Clear any participant session in this browser so roles stay strictly separated.
    clearParticipantSession(response);
    return response;
  } catch (err) {
    return serverError("auth-register", err);
  }
}
