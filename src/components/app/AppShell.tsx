"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { backFrom, drawsOwnBack } from "./back";
import { BackBar } from "./BackBar";
import { PAGE } from "./page-width";
import { SiteHeader } from "./SiteHeader";

/** The frame of every page: the same header, the way back, and the content over the whole screen. */
export function AppShell({ children, menu = true, strip, back = true, width = "" }: {
  children: ReactNode;
  menu?: boolean;
  strip?: boolean;
  /** Off for private links, and where a page has steps with their own way back. */
  back?: boolean;
  /** Only for pages that are mostly text. */
  width?: "" | "max-w-4xl" | "max-w-xl";
}) {
  const pathname = usePathname() ?? "";
  return (
    <div className="app-screen group/screen flex min-h-dvh flex-col bg-paper font-brand text-ink">
      <a
        href="#app-content"
        className="sr-only z-10 rounded-md bg-ink px-4 py-2 text-white focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        Skip to content
      </a>
      <SiteHeader menu={menu} strip={strip} />
      {menu && back && !drawsOwnBack(pathname) && <div className={`pt-2 sm:pt-3 ${PAGE}`}><BackBar back={backFrom(pathname)} /></div>}
      {/* On a phone the menu lies over the bottom of the page. */}
      <main id="app-content" className={`flex grow flex-col pt-3 print:p-5 sm:pt-4 pb-6 max-md:group-has-data-tabs/screen:pb-24 md:pb-10 ${PAGE}`}>
        {width ? <div className={`mx-auto w-full ${width}`}>{children}</div> : <div className="page-body flex grow flex-col">{children}</div>}
      </main>
    </div>
  );
}
