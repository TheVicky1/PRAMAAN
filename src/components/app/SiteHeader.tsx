"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { MY_BADGES } from "@/components/participant/links";
import { MeStrip } from "./MeStrip";
import { useMe } from "./me";
import { PAGE } from "./page-width";
import { navLinks, ORGANISER_HOME } from "./platform-links";
import { TabBar } from "./TabBar";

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
  const participantSpace = isOn(["/participate", MY_BADGES]);
  const mine = pathname === MY_BADGES;
  const links = navLinks(eventId);
  return (
    <div className="font-brand print:hidden">
      <header className="bg-signal text-ink">
        <div className={`flex items-center gap-x-6 lg:gap-x-10 ${PAGE}`}>
          <Link href="/" className={`rounded-sm py-2.5 font-display text-2xl md:py-3.5 ${RING}`}>PRAMAAN</Link>
          {menu && (
            <div className="hidden grow items-center gap-x-6 md:flex lg:gap-x-10">
              {!organising && (
                <nav aria-label="Main" className="flex gap-x-7">
                  {links.map(({ href, label, on }) => (
                    <Link key={label} href={href} aria-current={isOn(on) ? "page" : undefined} className={`whitespace-nowrap border-b-5 border-transparent px-1 pb-3 pt-4 font-medium hover:border-geru focus-visible:-outline-offset-3 aria-[current=page]:border-ink aria-[current=page]:font-semibold ${RING}`}>
                      {label}
                    </Link>
                  ))}
                </nav>
              )}
              {!organising && (
                <Link href={MY_BADGES} aria-current={mine ? "page" : undefined} className={`ml-auto whitespace-nowrap rounded-sm py-2 font-medium underline-offset-6 hover:underline aria-[current=page]:font-semibold aria-[current=page]:underline ${RING}`}>
                  My badges
                </Link>
              )}
              {!participantSpace && (
                <Link href={ORGANISER_HOME} aria-current={organising ? "page" : undefined} className={`hand-drawn whitespace-nowrap bg-white px-3.5 py-1 font-semibold hover:bg-cream focus-visible:outline-offset-3 ${organising ? "ml-auto" : ""} ${RING}`}>
                  Organisers
                </Link>
              )}
            </div>
          )}
        </div>
        <div aria-hidden="true" className="h-5 bg-[url(/art/border.svg)] bg-[length:1.5rem_1.25rem] bg-repeat-x" />
      </header>
      {/* These pages already show the badge, or belong to the organiser. */}
      {menu && strip && !organising && !mine && <MeStrip />}
      {menu && (
        <TabBar
          tabs={[
            { href: "/app", label: "Home", icon: "home", on: pathname === "/app" },
            { href: links[0].href, label: "Badge", icon: "badge", on: isOn(links[0].on) },
            { href: links[1].href, label: "Post", icon: "post", on: isOn(links[1].on) },
            { href: MY_BADGES, label: "My badges", icon: "mine", on: mine },
            { href: ORGANISER_HOME, label: "Organise", icon: "organise", on: organising },
          ]}
        />
      )}
    </div>
  );
}
