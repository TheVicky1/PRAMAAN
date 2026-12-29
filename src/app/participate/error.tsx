"use client";

import { useRouter } from "next/navigation";
import { startTransition } from "react";
import { FullMessage } from "@/components/app/FullMessage";
import { PRIMARY } from "@/components/organiser/ui";

export default function ParticipateError({ reset }: { reset: () => void }) {
  const router = useRouter();
  // reset() alone redraws the failed result. The server has to be asked again.
  const retry = () =>
    startTransition(() => {
      router.refresh();
      reset();
    });

  return (
    <div role="alert" className="page-body fill flex flex-col">
      <FullMessage title="This page didn’t load" text="Check your connection and try again.">
        <button type="button" onClick={retry} className={PRIMARY}>Try again</button>
      </FullMessage>
    </div>
  );
}
