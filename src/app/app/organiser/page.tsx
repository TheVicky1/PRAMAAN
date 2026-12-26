import type { Metadata } from "next";
import { AuthPanel } from "@/components/organiser/AuthPanel";
import { EventList } from "@/components/organiser/EventList";
import { getAuthenticatedOrganiser } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Your events | PRAMAAN" };

export default async function OrganiserPage() {
  const session = await getAuthenticatedOrganiser();
  return session ? <EventList organiserName={session.name} /> : <AuthPanel />;
}
