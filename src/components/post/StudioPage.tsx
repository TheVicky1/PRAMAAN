"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/app/AppShell";
import { FullMessage } from "@/components/app/FullMessage";
import { BadgePageOutline } from "@/components/app/Outlines";
import { PRIMARY, SECONDARY } from "@/components/organiser/ui";
import { MY_BADGES } from "@/components/participant/links";
import { toProblem } from "@/components/participate/participate-api";
import type { PublicEvent } from "@/lib/events/public-event";
import { findMyBadge, type MyBadge } from "./my-badge";
import { Studio } from "./Studio";

function Message({ title, text, children }: { title: string; text: string; children: React.ReactNode }) {
  return (
    <AppShell>
      <FullMessage title={title} text={text}>
        {children}
        <a href="/post" className={SECONDARY}>Make a post without a badge</a>
      </FullMessage>
    </AppShell>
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
  if (!found) return <AppShell><BadgePageOutline says="Opening your badge" /></AppShell>;
  if (found === "failed") {
    return (
      <Message title="We couldn’t open your badge" text="Check your connection, then try again.">
        <button type="button" onClick={() => window.location.reload()} className={PRIMARY}>Try again</button>
      </Message>
    );
  }
  if (found === "missing") return <Message title="This badge isn’t on this phone" text="Open it on the phone you made it with. You can also make a post without it."><Link href={MY_BADGES} className={PRIMARY}>My badges</Link></Message>;
  if (found.status !== "valid") {
    return (
      <Message title={found.status === "pending" || found.status === "flagged" ? "Your badge isn’t approved yet" : "This badge can’t be used"} text={`${found.event.issuerName} checks every badge for ${found.event.name}.`}>
        <Link href={`/participate/${found.event.id}`} className={PRIMARY}>See your badge</Link>
      </Message>
    );
  }
  const { languageCode, fullNameEn, fullNameNative } = found;
  return <Studio event={found.event} badge={{ languageCode, fullNameEn, fullNameNative, fields: {} }} badgeId={badgeId} say={say} put={put} origin={origin} />;
}
