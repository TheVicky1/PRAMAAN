import { headers } from "next/headers";

/** The site's public address. QR codes are printed with it, so set NEXT_PUBLIC_APP_URL on the live site. */
export async function siteOrigin(): Promise<string> {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (configured) return configured;
  const incoming = await headers();
  const host = incoming.get("host") ?? "localhost:3000";
  return `${incoming.get("x-forwarded-proto") ?? "http"}://${host}`;
}
