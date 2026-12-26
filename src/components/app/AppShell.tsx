"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { PLATFORM_LINKS } from "./platform-links";

/** Shared platform frame. Any route can wrap itself in this to get the same header. */
export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();

  return (
    <div className="flex min-h-dvh flex-col bg-mist font-brand text-ink">
      <a
        href="#app-content"
        className="sr-only z-10 rounded-md bg-ink px-4 py-2 text-white focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        Skip to content
      </a>

      <header className="border-b border-line bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-10 px-5 sm:px-8 md:flex-nowrap md:justify-start">
          <Link
            href="/app"
            className="rounded-sm py-4 font-display text-2xl focus-visible:outline-3 focus-visible:outline-cobalt"
          >
            PRAMAAN
          </Link>

          <nav
            aria-label="Platform"
            className="order-last -mx-1 flex w-full gap-2 text-[0.9375rem] min-[360px]:gap-5 md:order-none md:text-base md:mx-0 md:w-auto md:gap-7"
          >
            {PLATFORM_LINKS.map((link) => {
              const isCurrent =
                pathname === link.href || pathname.startsWith(`${link.href}/`);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  aria-current={isCurrent ? "page" : undefined}
                  className="whitespace-nowrap border-b-3 border-transparent px-1 pb-3 pt-1 font-medium text-ink-soft hover:text-ink focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-cobalt aria-[current=page]:border-signal-deep aria-[current=page]:text-ink md:pb-4 md:pt-5"
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>

          <Link
            href="/"
            className="rounded-sm py-1 text-ink-soft underline-offset-4 hover:text-ink hover:underline focus-visible:outline-3 focus-visible:outline-cobalt md:ml-auto"
          >
            Back to website
          </Link>
        </div>
      </header>

      <main id="app-content" className="mx-auto w-full max-w-6xl grow px-5 py-10 sm:px-8 sm:py-14">
        {children}
      </main>
    </div>
  );
}
