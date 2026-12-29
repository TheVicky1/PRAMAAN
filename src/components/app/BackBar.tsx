import Link from "next/link";
import type { ReactNode } from "react";
import type { Back } from "./back";

const BACK = "-ml-2 inline-flex min-h-11 min-w-0 items-center gap-1.5 rounded-lg py-1 pl-1 pr-3 text-left text-lg font-semibold leading-tight hover:bg-ink/8 focus-visible:outline-3 focus-visible:outline-current";

const Arrow = () => (
  <svg aria-hidden="true" viewBox="0 0 24 24" className="size-6 shrink-0"><path d="M14.5 5.5 8 12l6.5 6.5" fill="none" stroke="currentColor" strokeWidth="2.75" strokeLinecap="round" strokeLinejoin="round" /></svg>
);

/** One step back on the same page. */
export interface StepBack {
  onBack: () => void;
  label: string;
}

/** The way back, always at the top left of a page. The rest of the row is for the page itself. */
export function BackBar({ back, children }: { back: Back | StepBack; children?: ReactNode }) {
  const inside = <><Arrow /><span className="line-clamp-1"><span className="sr-only">Back to </span>{back.label}</span></>;
  return (
    <div className="mb-2 flex min-h-11 items-center justify-between gap-x-6 print:hidden">
      {"href" in back
        ? <Link href={back.href} className={BACK}>{inside}</Link>
        : <button type="button" onClick={back.onBack} className={BACK}>{inside}</button>}
      {children}
    </div>
  );
}
