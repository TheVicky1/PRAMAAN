import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { ServiceUnavailable } from "@/components/app/ServiceUnavailable";
import { BadgePreview } from "@/components/organiser/BadgePreview";
import { PRIMARY, PageTitle, SECONDARY } from "@/components/organiser/ui";
import { eventLink } from "@/lib/events/links";
import { loadPublicEvent } from "@/lib/events/public-event";
import { siteOrigin } from "@/lib/events/site-origin";

export const dynamic = "force-dynamic";

const loadEvent = cache(loadPublicEvent);

interface Props {
  params: Promise<{ eventId: string }>;
}

/** What WhatsApp, X and LinkedIn show under a shared link. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const event = await loadEvent((await params).eventId).catch(() => null);
  if (!event) return {};
  const origin = await siteOrigin();
  const title = `${event.name} | PRAMAAN`;
  const description = `Badges for ${event.name}, with every name in English and in its own script.`;
  return {
    title,
    description,
    openGraph: {
      title: event.name,
      description,
      type: "website",
      siteName: "PRAMAAN",
      url: eventLink(event.id, origin),
      images: [{ url: new URL("/art/share.jpg", origin), width: 1200, height: 630, alt: "Two bags with badges on them, waiting in a queue" }],
    },
    twitter: { card: "summary_large_image" },
  };
}

export default async function PublicEventPage({ params }: Props) {
  let event;
  try {
    event = await loadEvent((await params).eventId);
  } catch {
    return (
      <ServiceUnavailable
        title="This event page can’t be loaded right now"
        detail="We couldn’t reach the event database. Please try again in a moment."
      />
    );
  }
  if (!event) notFound();
  const { hostName } = event.themeConfig;
  return (
    <div className="grid items-center gap-10 md:grid-cols-2 md:gap-12">
      <div>
        <PageTitle>{event.name}</PageTitle>
        <p className="mt-3 text-xl leading-snug wrap-anywhere">
          {hostName && <span className="block font-semibold">{hostName}</span>}
          Badges issued by {event.issuerName}
        </p>
        <p className="mt-6 max-w-[40ch] text-xl leading-snug">Going to this event? Say your name in your own language and get a badge with it written in English and in your script.</p>
        <Link href={`/participate/${event.id}`} className={`mt-6 ${PRIMARY}`}>Get your badge</Link>
        <p className="mt-3 max-w-[40ch] text-lg leading-snug text-ink-soft">The organiser checks every badge before it can be used.</p>
        <p className="mt-8 max-w-[40ch] text-xl leading-snug">Already been there? Talk for 20 seconds and get a finished post about it.</p>
        <Link href={`/post?event=${event.id}&say=been`} className={`mt-4 ${SECONDARY}`}>Make your post</Link>
      </div>
      <figure>
        <BadgePreview event={event} issuerName={event.issuerName} />
        <figcaption className="mt-3 text-center text-lg text-ink-soft">A sample. This is not a real person.</figcaption>
      </figure>
    </div>
  );
}
