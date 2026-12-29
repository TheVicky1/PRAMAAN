"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { EventsOutline } from "@/components/app/Outlines";
import type { EventConfig } from "@/types/pramaan";
import { BadgeLanyard } from "./BadgeLanyard";
import { BadgePreview } from "./BadgePreview";
import { listCards, listEvents, signOut, toApiError, type OrganiserApiError } from "./organiser-api";
import { FOCUS, PRIMARY, PageTitle, Problem } from "./ui";

const NEW_EVENT = "/app/organiser/events/new";
const CARD = `hand-drawn flex h-full flex-col ${FOCUS}`;

export function EventList({ organiserName }: { organiserName: string }) {
  const router = useRouter();
  const [events, setEvents] = useState<EventConfig[] | null>(null);
  const [toCheck, setToCheck] = useState<Map<string, number>>(new Map());
  const [error, setError] = useState<OrganiserApiError | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [latest, cards] = await Promise.all([listEvents(), listCards()]);
      const counts = new Map<string, number>();
      for (const card of cards) {
        if (card.status === "flagged" || card.status === "pending") counts.set(card.eventId, (counts.get(card.eventId) ?? 0) + 1);
      }
      setToCheck(counts);
      setEvents(latest);
    } catch (cause) {
      setError(toApiError(cause));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function leave() {
    try {
      await signOut();
      router.refresh();
    } catch (cause) {
      setError(toApiError(cause));
    }
  }

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-1">
        <PageTitle>Your events</PageTitle>
        <p className="pb-1 text-lg text-ink-soft wrap-anywhere">
          Signed in as {organiserName}.{" "}
          <button type="button" onClick={leave} className={`rounded-sm font-semibold text-ink underline underline-offset-4 ${FOCUS}`}>Sign out</button>
        </p>
      </div>

      <div className="mt-4 has-[>*]:mb-4">
        <Problem error={error} onRetry={load} />
      </div>
      {!events && !error && <EventsOutline />}
      {events?.length === 0 && (
        <div className="fill hand-drawn grid overflow-hidden bg-white lg:grid-cols-[2fr_3fr]">
          <div className="flex flex-col items-start justify-center p-6 sm:p-10 lg:p-14">
            <h2 className="font-display text-4xl leading-tight">No events yet</h2>
            <p className="mb-6 mt-2 max-w-[40ch] text-xl leading-snug text-ink-soft">Design a badge and get a link to share with everyone coming.</p>
            <Link href={NEW_EVENT} className={PRIMARY}>Create your first event</Link>
          </div>
          <div className="relative min-h-52 border-ink max-lg:order-first max-lg:border-b-[2.5px] lg:border-l-[2.5px]">
            <Image src="/art/campus-counter.webp" alt="" fill sizes="(min-width: 1024px) 60vw, 95vw" quality={90} className="object-cover" />
          </div>
        </div>
      )}
      {events && events.length > 0 && (
        <ul className="fill grid gap-4 sm:auto-rows-[minmax(21rem,1fr)] sm:grid-cols-2 lg:grid-cols-3 lg:gap-5">
          <li className="max-h-[42rem]">
            <Link href={NEW_EVENT} className={`${CARD} items-center justify-center gap-3 bg-signal p-5 hover:bg-white max-sm:flex-row`}>
              <span aria-hidden="true" className="grid size-12 place-items-center rounded-full bg-ink text-white sm:size-20">
                <svg viewBox="0 0 24 24" className="size-1/2"><path d="M12 4v16M4 12h16" stroke="currentColor" strokeWidth="3" strokeLinecap="round" /></svg>
              </span>
              <span className="font-display text-3xl leading-tight">New event</span>
            </Link>
          </li>
          {events.map((event) => {
            const waiting = toCheck.get(event.id) ?? 0;
            return (
              <li key={event.id} className="max-h-[42rem]">
                <Link href={`/app/organiser/events/${event.id}`} className={`${CARD} group overflow-hidden bg-white max-sm:flex-row`}>
                  {/* Its own badge, shrunk, so an event is known by sight. */}
                  <span aria-hidden="true" className="grid shrink-0 place-content-center overflow-hidden border-ink bg-mist max-sm:w-28 max-sm:border-r-[2.5px] sm:min-h-0 sm:grow sm:basis-0 sm:border-b-[2.5px]">
                    <span className="block w-[22rem] max-sm:[zoom:.22] sm:[zoom:.48]">
                      <BadgeLanyard primaryColor={event.themeConfig.primaryColor} accentColor={event.themeConfig.accentColor} />
                      <BadgePreview event={event} issuerName={organiserName} />
                    </span>
                  </span>
                  <span className="flex min-w-0 grow flex-wrap items-center justify-between gap-x-5 gap-y-2 p-4 sm:grow-0 sm:p-5">
                    <span className="min-w-0">
                      <span className="block text-xl font-semibold leading-snug wrap-anywhere group-hover:underline">{event.name}</span>
                      <span className="block text-ink-soft">Created {new Date(event.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}</span>
                    </span>
                    <span className={waiting ? "rounded-lg bg-geru px-3 py-1 text-lg font-semibold text-white" : "text-lg text-ink-soft"}>
                      {waiting ? `${waiting} to check` : "Nothing to check"}
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
