"use client";

import Link from "next/link";
import { useRef } from "react";
import { CardDownloads } from "@/components/card/CardDownloads";
import { IdCard } from "@/components/card/IdCard";
import { PRIMARY, PageTitle } from "@/components/organiser/ui";
import { LINK } from "@/components/participate/ui";
import { cardLink } from "@/lib/events/links";
import type { CardStatus } from "@/types/pramaan";
import { postEditor } from "./links";
import type { MyBadge } from "./participant-api";

/** A flagged badge says the same as a waiting one, like on the badge page. */
const WORDS: Record<CardStatus, { title: string; tone: string; next: (issuer: string) => string }> = {
  valid: { title: "Approved", tone: "text-peacock", next: (issuer) => `${issuer} checked and approved it.` },
  pending: { title: "Waiting for approval", tone: "text-geru", next: (issuer) => `You can download it and make a post once ${issuer} approves it.` },
  flagged: { title: "Waiting for approval", tone: "text-geru", next: (issuer) => `You can download it and make a post once ${issuer} approves it.` },
  revoked: { title: "Not valid", tone: "text-geru", next: (issuer) => `Ask ${issuer} what to do next.` },
  expired: { title: "Expired", tone: "text-ink-soft", next: (issuer) => `Ask ${issuer} if you need a new one.` },
};

function Badge({ badge, origin }: { badge: MyBadge; origin: string }) {
  const drawing = useRef<HTMLDivElement>(null);
  const { event, cardId, status } = badge;
  const words = WORDS[status];
  const heading = `badge-${cardId}`;
  return (
    <li>
      <article aria-labelledby={heading} className="grid grid-cols-1 gap-7 border-t-2 border-ink pt-8 md:grid-cols-[22rem_1fr] md:gap-12">
        <IdCard ref={drawing} event={event} card={badge} link={cardLink(cardId, origin)} />
        <div className="min-w-0 space-y-5 max-md:order-first">
          <div>
            <h2 id={heading} className="font-display text-3xl leading-tight wrap-anywhere sm:text-4xl">{event.name}</h2>
            <p className={`mt-2 text-xl font-semibold ${words.tone}`}>{words.title}</p>
            <p className="mt-1 max-w-[44ch] text-lg leading-snug wrap-anywhere">{words.next(event.issuerName)}</p>
          </div>
          {status === "valid" && (
            <>
              <Link href={postEditor(cardId)} className={PRIMARY}>Make your post</Link>
              <div>
                <h3 className="mb-2 text-lg font-semibold">Download badge</h3>
                <CardDownloads card={drawing} names={[event.name, badge.fullNameEn]} />
              </div>
            </>
          )}
        </div>
      </article>
    </li>
  );
}

export function MyBadges({ name, badges, origin, leaving, onSignOut }: {
  name: string;
  badges: MyBadge[];
  /** The site's public address, for the QR codes. */
  origin: string;
  leaving: boolean;
  onSignOut: () => void;
}) {
  return (
    <>
      <PageTitle>My badges</PageTitle>
      <p className="mt-1 text-lg text-ink-soft wrap-anywhere">
        Signed in as {name}.{" "}
        <button type="button" disabled={leaving} onClick={onSignOut} className={`${LINK} text-ink`}>Sign out</button>
      </p>
      {badges.length === 0 ? (
        <div className="hand-drawn mt-8 bg-white p-8 sm:p-12">
          <h2 className="font-display text-3xl">No badges yet</h2>
          <p className="mb-6 mt-2 max-w-[48ch] text-xl leading-snug text-ink-soft">
            Open the link your organiser sent you and make your badge. Then choose &ldquo;Save your badge&rdquo; and it shows up here.
          </p>
          <Link href="/participate/demo" className={PRIMARY}>Make a sample badge</Link>
        </div>
      ) : (
        <ul className="mt-8 space-y-12">
          {badges.map((badge) => <Badge key={badge.cardId} badge={badge} origin={origin} />)}
        </ul>
      )}
    </>
  );
}
