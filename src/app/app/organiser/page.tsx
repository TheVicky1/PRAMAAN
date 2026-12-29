import type { Metadata } from "next";
import { AuthPanel } from "@/components/organiser/AuthPanel";
import { EventList } from "@/components/organiser/EventList";
import { getAuthenticatedOrganiser } from "@/lib/auth/session";

/** The same address shows the sign-in form to someone who is signed out. */
export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getAuthenticatedOrganiser()) ? "Your events | PRAMAAN" : "For organisers | PRAMAAN" };
}

export default async function OrganiserPage() {
  const session = await getAuthenticatedOrganiser();
  return session ? <EventList organiserName={session.name} /> : <AuthPanel />;
}
