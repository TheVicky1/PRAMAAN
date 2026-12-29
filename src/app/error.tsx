"use client";

import Link from "next/link";
import { AppShell } from "@/components/app/AppShell";
import { FullMessage } from "@/components/app/FullMessage";
import { PRIMARY, SECONDARY } from "@/components/organiser/ui";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <AppShell>
      <FullMessage title="Something went wrong" text="We couldn’t load this page right now. Try again, or go back to the start page.">
        <button type="button" onClick={() => reset()} className={PRIMARY}>Try again</button>
        <Link href="/app" className={SECONDARY}>Go to the start page</Link>
      </FullMessage>
    </AppShell>
  );
}
