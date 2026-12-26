"use client";

import { useRouter } from "next/navigation";
import { startTransition } from "react";
import { PRIMARY, PageTitle } from "@/components/organiser/ui";

export default function OrganiserError({ reset }: { reset: () => void }) {
  const router = useRouter();
  // reset() alone redraws the failed result. The server has to be asked again.
  const retry = () =>
    startTransition(() => {
      router.refresh();
      reset();
    });

  return (
    <div role="alert">
      <PageTitle>This page didn&rsquo;t load</PageTitle>
      <p className="mb-6 mt-3 max-w-[44ch] text-xl leading-snug text-ink-soft">The server could not be reached. Your events and cards are safe.</p>
      <button type="button" onClick={retry} className={PRIMARY}>Try again</button>
    </div>
  );
}
