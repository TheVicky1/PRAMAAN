import { cookies } from "next/headers";
import type { NextResponse } from "next/server";
import { sessionCookieOptions } from "@/lib/auth/session";
import { readToken, signToken } from "@/lib/auth/signed-token";

export interface Participant {
  id: string;
  email: string;
  name: string;
}

/** Not the organiser's cookie, and signed as its own kind, so neither login works as the other. */
export const PARTICIPANT_COOKIE = "pramaan_participant";
const TTL_SECONDS = 7 * 24 * 60 * 60;

function setCookie(response: NextResponse, value: string, maxAge: number): void {
  response.cookies.set({ ...sessionCookieOptions(maxAge), name: PARTICIPANT_COOKIE, value });
}

export function logIn(response: NextResponse, { id, email, name }: Participant): void {
  setCookie(response, signToken("participant-session", { id, email, name }, TTL_SECONDS), TTL_SECONDS);
  // Clear any organiser session in this browser so participant and organiser dashboards never overlap.
  response.cookies.set({ ...sessionCookieOptions(0), value: "" });
}

export const logOut = (response: NextResponse) => setCookie(response, "", 0);

export async function currentParticipant(): Promise<Participant | null> {
  const token = (await cookies()).get(PARTICIPANT_COOKIE)?.value;
  return token ? readToken<Participant>("participant-session", token) : null;
}
