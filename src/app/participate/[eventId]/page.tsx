import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { ParticipantFlow } from "@/components/participate/ParticipantFlow";
import { loadPublicEvent } from "@/lib/events/public-event";
import { siteOrigin } from "@/lib/events/site-origin";

export const dynamic = "force-dynamic";

const loadEvent = cache(loadPublicEvent);

interface Props {
  params: Promise<{ eventId: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const event = await loadEvent((await params).eventId).catch(() => null);
  return event ? { title: `${event.name} | PRAMAAN` } : {};
}

export default async function ParticipatePage({ params }: Props) {
  const event = await loadEvent((await params).eventId);
  if (!event) notFound();
  return <ParticipantFlow event={event} origin={await siteOrigin()} />;
}
