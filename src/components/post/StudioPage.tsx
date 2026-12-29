"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { FOCUS, PRIMARY } from "@/components/organiser/ui";
import { toProblem } from "@/components/participate/participate-api";
import type { PublicEvent } from "@/lib/events/public-event";
import { findMyBadge, type MyBadge } from "./my-badge";
import { Studio } from "./Studio";

function Message({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main className="grid min-h-svh place-items-center bg-signal p-6 font-brand text-ink">
      <div className="max-w-[34rem]">
        <h1 className="font-display text-[clamp(2.25rem,7vw,3.75rem)] leading-[1.05]">{title}</h1>
        <div className="mt-4 text-xl leading-snug">{children}</div>
        <a href="/post" className={`mt-7 ${PRIMARY}`}>Make a post without a badge</a>
      </div>
    </main>
  );
}

/** Opens the studio. With a badge, it first checks that the badge is theirs and approved. */
export function StudioPage({ event, badgeId, say, put = false, origin }: { event: PublicEvent | null; badgeId: string | null; say?: "going" | "been" | null; put?: boolean; origin: string }) {
  const [found, setFound] = useState<MyBadge | "missing" | "failed" | null>(null);
  useEffect(() => {
    if (!badgeId) return;
    const left = new AbortController();
    findMyBadge(badgeId, left.signal).then(setFound, (error) => {
      if (!left.signal.aborted) setFound(toProblem(error).canRetry ? "failed" : "missing");
    });
    return () => left.abort();
  }, [badgeId]);

  if (!badgeId) return <Studio event={event} badge={null} say={say} origin={origin} />;
  if (!found) return <main aria-busy="true" className="min-h-svh bg-signal"><p role="status" className="sr-only">Opening your badge</p></main>;
  if (found === "failed") {
    return (
      <Message title="We couldn’t open your badge">
        <p>Check your connection, then <button type="button" onClick={() => window.location.reload()} className={`font-semibold underline underline-offset-4 ${FOCUS}`}>try again</button>.</p>
      </Message>
    );
  }
  if (found === "missing") return <Message title="This badge isn’t on this phone"><p>Open it on the phone you made it with. You can also make a post without it.</p></Message>;
  if (found.status !== "valid") {
    return (
      <Message title={found.status === "pending" || found.status === "flagged" ? "Your badge isn’t approved yet" : "This badge can’t be used"}>
        <p>{found.event.issuerName} checks every badge for {found.event.name}. <Link href={`/participate/${found.event.id}`} className={`font-semibold underline underline-offset-4 ${FOCUS}`}>See your badge</Link></p>
      </Message>
    );
  }
  const { languageCode, fullNameEn, fullNameNative } = found;
  return <Studio event={found.event} badge={{ languageCode, fullNameEn, fullNameNative, fields: {} }} badgeId={badgeId} say={say} put={put} origin={origin} />;
}
