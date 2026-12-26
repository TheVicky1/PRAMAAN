import { NextResponse } from "next/server";
import { z } from "zod";
import { dbQuery } from "@/lib/db/pool";
import {
  sessionCookieOptions,
  signSessionToken,
  verifyPassword,
} from "@/lib/auth/session";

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

export async function POST(request: Request): Promise<NextResponse> {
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
    const result = await dbQuery<OrganiserAuthRow>(
      `SELECT id, email, name, password_hash, created_at
       FROM organisers WHERE email = $1 LIMIT 1`,
      [email]
    );

    const organiser = result.rows[0];
    if (!organiser || !verifyPassword(parsed.data.password, organiser.password_hash)) {
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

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
    return response;
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Login failed" },
      { status: 500 }
    );
  }
}
