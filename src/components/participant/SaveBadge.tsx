"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { SECONDARY } from "@/components/organiser/ui";
import { LINK, Notice } from "@/components/participate/ui";
import { useRequest } from "@/components/participate/use-request";
import { claims, saveFromPhone, type Claim } from "./claims";
import { MY_BADGES, saveLink } from "./links";
import { whoAmI } from "./participant-api";

/** Offers to keep the badge in an account. Shows nothing for badges made before accounts. */
export function SaveBadge({ cardId, claim, justSent, onClaim }: {
  cardId: string;
  claim: Claim;
  /** Only then is it saved without asking: later, someone else may be signed in on this phone. */
  justSent: boolean;
  onClaim: (claim: Claim) => void;
}) {
  const [name, setName] = useState<string | null>(null);
  const { busy, problem, retry, run } = useRequest();

  useEffect(() => {
    if (!justSent || !claim || claim === "saved") return;
    run(
      async (signal) => {
        const who = await whoAmI(signal);
        if (who) await saveFromPhone(cardId, signal).finally(() => onClaim(claims.read(cardId)));
        return who;
      },
      (who) => setName(who?.name ?? null)
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, right after sending
  }, []);

  if (claim === "saved") {
    return (
      <p role="status" className="text-lg leading-snug wrap-anywhere">
        {name ? `Saved to ${name}’s account.` : "Saved to your account."} <Link href={MY_BADGES} className={LINK}>Open My badges</Link>
      </p>
    );
  }
  if (problem) return <Notice action={problem.canRetry && retry ? { label: "Try again", onClick: retry } : undefined}>{problem.message}</Notice>;
  if (!claim) return null;
  if (busy) return <p role="status" className="text-lg">Checking if you are signed in</p>;
  return (
    <section aria-labelledby="save-heading" className="hand-drawn bg-signal p-5 sm:p-6">
      <h2 id="save-heading" className="font-display text-3xl leading-tight">Save your badge</h2>
      <p className="mb-4 mt-1.5 text-lg leading-snug">Make an account or sign in, and you can open it on any phone. You can also skip this.</p>
      <Link href={saveLink(cardId)} className={SECONDARY}>Save your badge</Link>
    </section>
  );
}
