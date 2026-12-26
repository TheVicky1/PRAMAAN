import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { EventStudio } from "@/components/organiser/EventStudio";
import { getAuthenticatedOrganiser } from "@/lib/auth/session";

export const metadata: Metadata = { title: "New event | PRAMAAN" };

export default async function NewEventPage() {
  const session = await getAuthenticatedOrganiser();
  if (!session) redirect("/app/organiser");
  return <EventStudio issuerName={session.name} />;
}
