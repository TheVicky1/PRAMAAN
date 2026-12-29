import Link from "next/link";
import type { ReactNode } from "react";
import type { Back } from "./back";

const BACK = "-ml-2 inline-flex min-h-11 items-center gap-1.5 rounded-lg py-1 pl-1 pr-3 text-lg font-semibold hover:bg-ink/8 focus-visible:outline-3 focus-visible:outline-current";

const Arrow = () => (
  <svg aria-hidden="true" viewBox="0 0 24 24" className="size-6 shrink-0"><path d="M14.5 5.5 8 12l6.5 6.5" fill="none" stroke="currentColor" strokeWidth="2.75" strokeLinecap="round" strokeLinejoin="round" /></svg>
);

/** The way back, always at the top left of a page. The rest of the row is for the page itself. */
export function BackBar({ back, children }: { back: Back; children?: ReactNode }) {
  return (
    <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-6 gap-y-2 print:hidden">
      <Link href={back.href} className={BACK}><Arrow /><span><span className="sr-only">Back to </span>{back.label}</span></Link>
      {children}
    </div>
  );
}
