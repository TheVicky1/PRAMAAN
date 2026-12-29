"use client";

import { useRouter } from "next/navigation";
import { startTransition } from "react";
import { FullMessage } from "@/components/app/FullMessage";
import { PRIMARY } from "@/components/organiser/ui";

export default function OrganiserError({ reset }: { reset: () => void }) {
  const router = useRouter();
  // reset() alone redraws the failed result. The server has to be asked again.
  const retry = () =>
    startTransition(() => {
      router.refresh();
      reset();
    });

  return (
    <div role="alert" className="page-body fill flex flex-col">
      <FullMessage title="This page didn’t load" text="The server could not be reached. Your events and cards are safe.">
        <button type="button" onClick={retry} className={PRIMARY}>Try again</button>
      </FullMessage>
    </div>
  );
}
