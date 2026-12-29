import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ReviewQueue } from "@/components/organiser/ReviewQueue";
import { ShareLink } from "@/components/organiser/ShareLink";
import { FOCUS, PageTitle, SECONDARY } from "@/components/organiser/ui";
import { getAuthenticatedOrganiser } from "@/lib/auth/session";
import { dbQuery } from "@/lib/db/pool";
import { participantLink } from "@/lib/events/links";
import { siteOrigin } from "@/lib/events/site-origin";
import { isValidUuid } from "@/lib/safety/gov-id-guard";

export const metadata: Metadata = { title: "Event | PRAMAAN" };

export default async function EventPage({ params }: { params: Promise<{ eventId: string }> }) {
  const session = await getAuthenticatedOrganiser();
  if (!session) redirect("/app/organiser");

  const { eventId } = await params;
  if (!isValidUuid(eventId)) notFound();
  // Someone else's event looks the same as a missing one, so ids can't be probed.
  const { rows } = await dbQuery<{ id: string; name: string; theme_config: { fields?: string[] } | null }>(
    "SELECT id, name, theme_config FROM events WHERE id = $1 AND organiser_id = $2 LIMIT 1",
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
      <section aria-labelledby="try-heading" className="mt-10">
        <h2 id="try-heading" className="font-display text-3xl leading-tight">See it the way they will</h2>
        <p className="mt-1.5 max-w-[60ch] text-lg leading-snug">Make one badge yourself before you share the link. It shows up in the review queue below like any other.</p>
        {/* New tabs, so the queue stays open to approve the test badge. */}
        <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-3">
          <a href={`/participate/${event.id}`} target="_blank" rel="noopener" className={SECONDARY}>Try it as a participant</a>
          <a href={`/event/${event.id}`} target="_blank" rel="noopener" className={`rounded-sm py-1.5 text-lg font-semibold underline underline-offset-4 ${FOCUS}`}>See the public page</a>
        </div>
      </section>
      <section aria-labelledby="review-heading" className="mt-12">
        <h2 id="review-heading" className="mb-5 font-display text-3xl leading-tight">Review queue</h2>
        <ReviewQueue eventId={event.id} fields={event.theme_config?.fields ?? []} />
      </section>
    </>
  );
}
