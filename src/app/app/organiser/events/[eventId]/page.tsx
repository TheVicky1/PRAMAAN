import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { EventTabs } from "@/components/organiser/EventTabs";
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
  const { rows } = await dbQuery<{ id: string; name: string; theme_config: { fields?: string[] } | null; waiting: number }>(
    `SELECT id, name, theme_config,
       (SELECT count(*)::int FROM cards WHERE cards.event_id = events.id AND cards.status IN ('flagged', 'pending')) AS waiting
     FROM events WHERE id = $1 AND organiser_id = $2 LIMIT 1`,
    [eventId, session.organiserId]
  );
  const event = rows[0];
  if (!event) notFound();

  const share = (
    <div className="grid grow gap-5 lg:grid-cols-[3fr_2fr] lg:gap-8">
      <ShareLink link={participantLink(event.id, await siteOrigin())} eventName={event.name} />
      <section aria-labelledby="try-heading" className="hand-drawn flex flex-col justify-center bg-white p-6 sm:p-8">
        <h2 id="try-heading" className="font-display text-3xl leading-tight">See it the way they will</h2>
        <p className="mt-2 max-w-[48ch] text-lg leading-snug">Make one badge yourself before you share the link. It shows up under Review badges like any other.</p>
        {/* New tabs, so this page stays open to approve the test badge. */}
        <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3">
          <a href={`/participate/${event.id}`} target="_blank" rel="noopener" className={SECONDARY}>Try it as a participant</a>
          <a href={`/event/${event.id}`} target="_blank" rel="noopener" className={`rounded-sm py-1.5 text-lg font-semibold underline underline-offset-4 ${FOCUS}`}>See the public page</a>
        </div>
      </section>
    </div>
  );

  return (
    <>
      <div className="mb-3">
        <PageTitle>{event.name}</PageTitle>
      </div>
      <EventTabs eventId={event.id} fields={event.theme_config?.fields ?? []} waiting={event.waiting} share={share} />
    </>
  );
}
