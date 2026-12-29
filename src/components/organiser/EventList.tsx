"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import type { EventConfig } from "@/types/pramaan";
import { BadgeLanyard } from "./BadgeLanyard";
import { BadgePreview } from "./BadgePreview";
import { listCards, listEvents, signOut, toApiError, type OrganiserApiError } from "./organiser-api";
import { FOCUS, PRIMARY, PageTitle, Problem } from "./ui";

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
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
        <div className="min-w-0">
          <PageTitle>Your events</PageTitle>
          <p className="mt-1 text-lg text-ink-soft wrap-anywhere">
            Signed in as {organiserName}.{" "}
            <button type="button" onClick={leave} className={`rounded-sm font-semibold text-ink underline underline-offset-4 ${FOCUS}`}>Sign out</button>
          </p>
        </div>
        {events && events.length > 0 && <Link href="/app/organiser/events/new" className={PRIMARY}>New event</Link>}
      </div>

      <div className="mt-8 space-y-5">
        <Problem error={error} onRetry={load} />
        {!events && !error && <p role="status" className="text-lg text-ink-soft">Loading your events…</p>}
        {events?.length === 0 && (
          <div className="hand-drawn bg-white p-8 sm:p-12">
            <h2 className="font-display text-3xl">No events yet</h2>
            <p className="mb-6 mt-2 max-w-[48ch] text-xl leading-snug text-ink-soft">Describe your badge in one line and get a link to share with everyone coming.</p>
            <Link href="/app/organiser/events/new" className={PRIMARY}>Create your first event</Link>
          </div>
        )}
        {events && events.length > 0 && (
          <ul className="hand-drawn overflow-hidden bg-white">
            {events.map((event) => {
              const waiting = toCheck.get(event.id) ?? 0;
              return (
                <li key={event.id} className="border-b-2 border-line last:border-b-0">
                  <Link href={`/app/organiser/events/${event.id}`} className="grid grid-cols-[auto_1fr] items-center gap-x-5 gap-y-1 px-5 py-4 hover:bg-cream focus-visible:outline-3 focus-visible:-outline-offset-4 focus-visible:outline-cobalt sm:grid-cols-[auto_1fr_auto] sm:px-7">
                    <span
                      aria-hidden="true"
                      className="pointer-events-none relative row-span-2 h-[122px] w-[72px] shrink-0 select-none overflow-hidden sm:row-span-1"
                    >
                      <span className="block w-[320px] origin-top-left scale-[0.215]">
                        <BadgeLanyard
                          primaryColor={event.themeConfig.primaryColor}
                          accentColor={event.themeConfig.accentColor}
                        />
                        <BadgePreview
                          event={{ name: event.name, logoUrl: event.logoUrl, themeConfig: event.themeConfig }}
                          issuerName={organiserName}
                        />
                      </span>
                    </span>
                    <span className="min-w-0">
                      <span className="block text-xl font-semibold leading-snug wrap-anywhere">{event.name}</span>
                      <span className="block text-ink-soft">Created {new Date(event.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}</span>
                    </span>
                    <span className={`text-lg font-semibold max-sm:col-start-2 ${waiting ? "text-geru" : "text-ink-soft"}`}>
                      {waiting ? `${waiting} to check` : "Nothing to check"}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </>
  );
}
