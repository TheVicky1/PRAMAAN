import type { NextResponse } from "next/server";
import { z } from "zod";
import { hashPassword } from "@/lib/auth/session";
import { dbQuery } from "@/lib/db/pool";
import { apiError } from "@/lib/intake/voice-http";
import { personal, readInput, serverError } from "@/lib/participant/http";
import { logIn, type Participant } from "@/lib/participant/session";

export const runtime = "nodejs";

const NAME = "Enter your name.";
const EMAIL = "Enter a valid email address.";
const PASSWORD = "Use a password of 8 to 128 characters.";
const RegisterSchema = z.object({
  name: z.string({ message: NAME }).trim().min(1, NAME).max(120, NAME).regex(/^\P{Cc}*$/u, NAME),
  email: z.string({ message: EMAIL }).trim().toLowerCase().email(EMAIL).max(200, EMAIL),
  password: z.string({ message: PASSWORD }).min(8, PASSWORD).max(128, PASSWORD),
});

export async function POST(request: Request): Promise<NextResponse> {
  const { data, failed } = await readInput(request, RegisterSchema, { name: "participant-register", perMinute: 20 });
  if (failed) return failed;
  try {
    // One statement, so two requests at once can't make two accounts.
    const { rows } = await dbQuery<Participant>(
      `INSERT INTO participants (email, name, password_hash) VALUES ($1, $2, $3)
       ON CONFLICT (email) DO NOTHING
       RETURNING id, email, name`,
      [data.email, data.name, hashPassword(data.password)]
    );
    const participant = rows[0];
    if (!participant) return apiError(409, "This email already has an account. Please log in.", "EMAIL_TAKEN");
    const response = personal({ participant }, 201);
    logIn(response, participant);
    return response;
  } catch (error) {
    return serverError("register", error);
  }
}
