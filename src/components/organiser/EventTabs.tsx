"use client";

import { useState, type KeyboardEvent, type ReactNode } from "react";
import { ReviewQueue } from "./ReviewQueue";
import { FOCUS } from "./ui";

const TABS = ["review", "share"] as const;
type Tab = (typeof TABS)[number];

/** Checking badges is what organisers come back for, so it opens first whenever something waits. */
export function EventTabs({ eventId, fields, waiting: known, share }: {
  eventId: string;
  fields: readonly string[];
  /** How many badges were waiting when the page was opened. */
  waiting: number;
  share: ReactNode;
}) {
  const [tab, setTab] = useState<Tab>(known > 0 ? "review" : "share");
  const [waiting, setWaiting] = useState(known);

  const move = (event: KeyboardEvent) => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const next = event.key === "Home" ? "review" : event.key === "End" ? "share" : tab === "review" ? "share" : "review";
    setTab(next);
    document.getElementById(`event-tab-${next}`)?.focus();
  };

  return (
    <div className="fill flex flex-col">
      <div role="tablist" aria-label="Event" onKeyDown={move} className="flex gap-6 border-b-[2.5px] border-ink sm:gap-8">
        {TABS.map((id) => (
          <button
            key={id}
            id={`event-tab-${id}`}
            type="button"
            role="tab"
            aria-selected={tab === id}
            aria-controls={`event-${id}`}
            tabIndex={tab === id ? 0 : -1}
            onClick={() => setTab(id)}
            className={`-mb-[2.5px] flex min-h-12 items-center gap-2.5 border-b-[6px] border-transparent text-xl font-semibold text-ink-soft hover:text-ink aria-selected:border-ink aria-selected:text-ink ${FOCUS}`}
          >
            {id === "share" ? "Share" : "Review badges"}
            {id === "review" && waiting > 0 && (
              <span className="grid h-7 min-w-7 place-items-center rounded-full bg-geru px-2 text-base font-bold leading-none text-white">{waiting}<span className="sr-only"> waiting</span></span>
            )}
          </button>
        ))}
      </div>
      {/* Both stay on the page, so the number keeps counting while the link is being shared. */}
      <div id="event-review" role="tabpanel" aria-labelledby="event-tab-review" hidden={tab !== "review"} className="flex grow flex-col pt-5 [&[hidden]]:hidden">
        <ReviewQueue eventId={eventId} fields={fields} onWaiting={setWaiting} />
      </div>
      <div id="event-share" role="tabpanel" aria-labelledby="event-tab-share" hidden={tab !== "share"} className="flex grow flex-col pt-5 [&[hidden]]:hidden">
        {share}
      </div>
    </div>
  );
}
