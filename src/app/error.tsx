"use client";

import Link from "next/link";
import { AppShell } from "@/components/app/AppShell";
import { PRIMARY, SECONDARY } from "@/components/organiser/ui";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <AppShell>
      <section className="mx-auto max-w-2xl py-8">
        <h1 className="font-display text-[clamp(2.25rem,6vw,3.75rem)] leading-tight text-ink">
          Something went wrong
        </h1>
        <p className="mt-4 max-w-[44ch] text-xl leading-normal text-ink-soft">
          We couldn&rsquo;t load this page right now. Try again, or go back to the start page.
        </p>
        <div className="mt-7 flex flex-wrap gap-3">
          <button type="button" onClick={() => reset()} className={PRIMARY}>
            Try again
          </button>
          <Link href="/app" className={SECONDARY}>
            Go to the start page
          </Link>
        </div>
      </section>
    </AppShell>
  );
}
