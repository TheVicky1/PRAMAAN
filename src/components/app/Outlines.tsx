import type { ReactNode } from "react";
import { BadgeLanyard } from "@/components/organiser/BadgeLanyard";

/**
 * Pale outlines of what a page is about to show, so it fills in instead of jumping.
 * They come in after a moment, so a page that opens at once never flashes them.
 */
function Outline({ says, seen = true, className = "", children }: {
  /** What screen readers hear. */
  says: string;
  /** Off when the page already has a heading that says enough. */
  seen?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className="fill flex flex-col">
      <p role="status" className={seen ? "text-xl" : "sr-only"}>{says}</p>
      <div aria-hidden="true" className={`grow animate-outline-in motion-reduce:animate-none ${seen ? "mt-6" : ""} ${className}`}>{children}</div>
    </div>
  );
}

const Bar = ({ className }: { className: string }) => <span className={`block rounded-md bg-ink/12 ${className}`} />;
const PULSE = "animate-pulse motion-reduce:animate-none";

interface Colours { primaryColor: string; accentColor: string }

/** A blank badge on its lanyard, in the event's colours once they are known. */
function BlankBadge({ colours }: { colours?: Colours }) {
  return (
    <div className="mx-auto w-full max-w-[22rem]">
      <BadgeLanyard primaryColor={colours?.primaryColor ?? "#d9d3c6"} accentColor={colours?.accentColor ?? "#ffffff"} />
      <div className="overflow-hidden rounded-2xl border-[2.5px] border-ink bg-white">
        <div className={`h-28 ${colours ? "" : "bg-ink/12"}`} style={colours && { background: colours.primaryColor }} />
        <div className={`space-y-3 p-6 pb-10 ${PULSE}`}>
          <Bar className="h-9 w-4/5" />
          <Bar className="h-6 w-3/5" />
          <Bar className="mt-8 h-4 w-1/4" />
          <Bar className="h-5 w-1/2" />
        </div>
      </div>
    </div>
  );
}

const Lines = () => (
  <div className={`space-y-4 ${PULSE}`}>
    <Bar className="h-9 w-3/4 max-w-96" />
    <Bar className="h-6 w-full max-w-md" />
    <Bar className="h-6 w-2/3 max-w-72" />
    <Bar className="!mt-8 h-14 w-44" />
  </div>
);

/** One badge with its news beside it. */
export function BadgePageOutline({ says, seen, colours, badgeFirst = false }: { says: string; seen?: boolean; colours?: Colours; badgeFirst?: boolean }) {
  return (
    <Outline says={says} seen={seen} className={`grid content-start gap-7 md:gap-12 ${badgeFirst ? "md:grid-cols-[22rem_1fr]" : "md:grid-cols-2"}`}>
      {badgeFirst ? <><BlankBadge colours={colours} /><Lines /></> : <><Lines /><BlankBadge colours={colours} /></>}
    </Outline>
  );
}

/** The organiser's events. */
export function EventsOutline() {
  return (
    <Outline says="Loading your events" seen={false} className="grid content-start gap-4 sm:auto-rows-[21rem] sm:grid-cols-2 lg:grid-cols-3 lg:gap-5">
      {[0, 1, 2].map((card) => (
        <div key={card} className="hand-drawn flex overflow-hidden bg-white max-sm:h-32 sm:flex-col">
          <div className="grid shrink-0 place-content-center overflow-hidden border-ink bg-mist max-sm:w-28 max-sm:border-r-[2.5px] sm:min-h-0 sm:grow sm:basis-0 sm:border-b-[2.5px]">
            <div className="w-[22rem] max-sm:[zoom:.22] sm:[zoom:.48]"><BlankBadge /></div>
          </div>
          <div className={`grow space-y-2.5 p-4 sm:grow-0 sm:p-5 ${PULSE}`}>
            <Bar className="h-6 w-3/5" />
            <Bar className="h-5 w-2/5" />
          </div>
        </div>
      ))}
    </Outline>
  );
}

/** The badges an organiser has to check. */
export function QueueOutline() {
  return (
    <Outline says="Loading badges" seen={false} className="flex flex-col">
      <div className={`mb-9 flex flex-wrap gap-2 ${PULSE}`}>{[0, 1, 2, 3].map((tab) => <Bar key={tab} className="h-11 w-24 sm:w-32" />)}</div>
      <div className="hand-drawn grow overflow-hidden bg-white">
        {[0, 1, 2].map((row) => (
          <div key={row} className={`grid gap-x-8 gap-y-4 border-b-2 border-line px-5 py-5 last:border-b-0 sm:px-7 md:grid-cols-[1fr_auto] md:items-center ${PULSE}`}>
            <div className="space-y-3">
              <Bar className="h-7 w-3/5 max-w-80" />
              <Bar className="h-5 w-4/5 max-w-md" />
            </div>
            <div className="grid grid-cols-2 gap-2.5 md:w-80"><Bar className="h-12" /><Bar className="h-12" /></div>
          </div>
        ))}
      </div>
    </Outline>
  );
}
