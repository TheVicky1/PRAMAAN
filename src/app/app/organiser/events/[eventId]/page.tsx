import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ReviewQueue } from "@/components/organiser/ReviewQueue";
import { ShareLink } from "@/components/organiser/ShareLink";
import { FOCUS, PageTitle } from "@/components/organiser/ui";
import { getAuthenticatedOrganiser } from "@/lib/auth/session";
import { dbQuery } from "@/lib/db/pool";
import { participantLink } from "@/lib/events/links";
import { isValidUuid } from "@/lib/safety/gov-id-guard";

export const metadata: Metadata = { title: "Event | PRAMAAN" };

async function siteOrigin() {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (configured) return configured;
  const incoming = await headers();
  const host = incoming.get("host") ?? "localhost:3000";
  return `${incoming.get("x-forwarded-proto") ?? "http"}://${host}`;
}

export default async function EventPage({ params }: { params: Promise<{ eventId: string }> }) {
  const session = await getAuthenticatedOrganiser();
  if (!session) redirect("/app/organiser");

  const { eventId } = await params;
  if (!isValidUuid(eventId)) notFound();
  // Someone else's event looks the same as a missing one, so ids can't be probed.
  const { rows } = await dbQuery<{ id: string; name: string }>(
    "SELECT id, name FROM events WHERE id = $1 AND organiser_id = $2 LIMIT 1",
    [eventId, session.organiserId]
  );
  const event = rows[0];
  if (!event) notFound();

  return (
    <>
      <Link href="/app/organiser" className={`rounded-sm text-lg font-semibold underline underline-offset-4 ${FOCUS}`}>Your events</Link>
      <div className="mb-7 mt-2">
        <PageTitle>{event.name}</PageTitle>
      </div>
      <ShareLink link={participantLink(event.id, await siteOrigin())} eventName={event.name} />
      <section aria-labelledby="review-heading" className="mt-12">
        <h2 id="review-heading" className="mb-5 font-display text-3xl leading-tight">Review queue</h2>
        <ReviewQueue eventId={event.id} />
      </section>
    </>
  );
}
