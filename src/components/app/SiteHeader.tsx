"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { MY_BADGES } from "@/components/participant/links";
import { MeStrip } from "./MeStrip";
import { useMe } from "./me";
import { navLinks, ORGANISER_HOME } from "./platform-links";

const RING = "focus-visible:outline-3 focus-visible:outline-ink";

/** The same top on every page. */
export function SiteHeader({ menu: wanted = true, strip = true }: {
  /** Off while someone is in the middle of something they could lose. */
  menu?: boolean;
  /** Off where another person's name is the point of the page. */
  strip?: boolean;
}) {
  const pathname = usePathname() ?? "";
  const eventId = useMe()?.eventId;
  // Nothing may lead away from a badge that is still being made. Once it is sent, this phone knows it.
  const menu = wanted && (!pathname.startsWith("/participate/") || pathname === `/participate/${eventId}`);
  const isOn = (paths: readonly string[]) => paths.some((path) => pathname === path || pathname.startsWith(`${path}/`));
  const organising = isOn([ORGANISER_HOME]);
  const mine = pathname === MY_BADGES;
  return (
    <div className="font-brand print:hidden">
      <header className="bg-signal text-ink">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-2.5 px-5 sm:gap-x-5 sm:px-8 md:flex-nowrap md:gap-x-6 lg:gap-x-10">
          <Link href="/" className={`mr-auto rounded-sm py-3.5 font-display text-2xl md:mr-0 ${RING}`}>PRAMAAN</Link>
          {menu && (
            <>
              <nav aria-label="Main" className="order-last -mx-1 flex w-full gap-x-4 sm:gap-x-7 md:order-none md:mx-0 md:w-auto">
                {navLinks(eventId).map(({ href, label, on }) => (
                  <Link key={label} href={href} aria-current={isOn(on) ? "page" : undefined} className={`whitespace-nowrap border-b-5 border-transparent px-1 pb-2 pt-1 font-medium hover:border-geru focus-visible:-outline-offset-3 aria-[current=page]:border-ink aria-[current=page]:font-semibold md:pb-3 md:pt-4 ${RING}`}>
                    {label}
                  </Link>
                ))}
              </nav>
              <Link href={MY_BADGES} aria-current={mine ? "page" : undefined} className={`whitespace-nowrap rounded-sm py-2 font-medium underline-offset-6 hover:underline aria-[current=page]:font-semibold aria-[current=page]:underline md:ml-auto ${RING}`}>
                My badges
              </Link>
              <Link href={ORGANISER_HOME} aria-current={organising ? "page" : undefined} className={`hand-drawn whitespace-nowrap bg-white px-2.5 py-1 sm:px-3.5 font-semibold hover:bg-cream focus-visible:outline-offset-3 ${RING}`}>
                Organisers
              </Link>
            </>
          )}
        </div>
        <div aria-hidden="true" className="h-7 bg-[url(/art/border.svg)] bg-[length:33.6px_28px] bg-repeat-x" />
      </header>
      {/* These pages already show the badge, or belong to the organiser. */}
      {menu && strip && !organising && !mine && <MeStrip />}
    </div>
  );
}
