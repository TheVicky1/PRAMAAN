"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { ActionBar } from "@/components/app/ActionBar";
import { CardDownloads } from "@/components/card/CardDownloads";
import { IdCard } from "@/components/card/IdCard";
import { PRIMARY, PageTitle, SECONDARY } from "@/components/organiser/ui";
import { isLive } from "@/components/participate/flow";
import { LINK } from "@/components/participate/ui";
import { cardLink } from "@/lib/events/links";
import { htmlLang } from "@/lib/languages";
import type { CardStatus } from "@/types/pramaan";
import type { MyBadge } from "./participant-api";
import { YourPost, useYourPost } from "./YourPost";

/** A flagged badge says the same as a waiting one, like on the badge page. */
const WAITING = { title: "Waiting for approval", chip: "bg-signal text-ink", next: (issuer: string) => `This page updates by itself once ${issuer} approves it.` };
const WORDS: Record<CardStatus, { title: string; chip: string; next: (issuer: string) => string }> = {
  valid: { title: "Approved", chip: "bg-peacock text-white", next: (issuer) => `${issuer} checked and approved it.` },
  pending: WAITING,
  flagged: WAITING,
  revoked: { title: "Not valid", chip: "bg-geru text-white", next: (issuer) => `Ask ${issuer} what to do next.` },
  expired: { title: "Expired", chip: "bg-line text-ink", next: (issuer) => `Ask ${issuer} if you need a new one.` },
};

const Chip = ({ status }: { status: CardStatus }) => (
  <span className={`inline-block shrink-0 rounded-full border-2 border-ink px-3 py-0.5 text-base font-semibold ${WORDS[status].chip}`}>{WORDS[status].title}</span>
);

/** A badge, what is happening with it, and its post. */
function Badge({ badge, origin, save, first = false }: { badge: MyBadge; origin: string; save: (() => void) | null; first?: boolean }) {
  const drawing = useRef<HTMLDivElement>(null);
  const { event, cardId, status } = badge;
  return (
    <div className="grid grid-cols-1 gap-7 md:grid-cols-[22rem_1fr] md:gap-12">
      <IdCard ref={drawing} event={event} card={badge} link={cardLink(cardId, origin)} />
      <div className="min-w-0 space-y-6">
        <div className="max-md:hidden"><Chip status={status} /></div>
        <p className="max-w-[44ch] text-balance text-xl leading-snug wrap-anywhere">{WORDS[status].next(event.issuerName)}</p>
        {isLive(status) && <YourPost badge={badge} origin={origin} barOnPhone={first} />}
        {status === "valid" && <CardDownloads quiet card={drawing} names={[event.name, badge.fullNameEn]} />}
        {save && (
          <p className="text-lg leading-snug">
            Only on this phone so far. <button type="button" onClick={save} className={LINK}>Save it to your account</button>
          </p>
        )}
      </div>
    </div>
  );
}

/** The newest badge's next step, always in view on a phone. */
function PostBar({ badge }: { badge: MyBadge }) {
  const { next } = useYourPost(badge);
  return (
    <div className="contents md:hidden">
      <ActionBar><Link href={next.href} className={`${PRIMARY} w-full text-center`}>{next.label}</Link></ActionBar>
    </div>
  );
}

/** A badge that is not the newest. It opens into the full badge. */
function Row({ badge, ...rest }: Parameters<typeof Badge>[0]) {
  const [open, setOpen] = useState(false);
  const { event, cardId, status } = badge;
  const panel = `badge-${cardId}`;
  return (
    <li className={`hand-drawn bg-white px-5 ${open ? "col-span-full" : ""}`}>
      <h3>
        <button type="button" aria-expanded={open} aria-controls={panel} onClick={() => setOpen(!open)} className="group flex w-full items-center gap-4 rounded-sm py-4 text-left focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-cobalt">
          <span aria-hidden="true" className="h-14 w-10 shrink-0 rounded-md border-2 border-ink max-sm:hidden" style={{ background: `linear-gradient(${event.themeConfig.primaryColor} 60%, ${event.themeConfig.accentColor} 60%)` }} />
          <span className="min-w-0 flex-1">
            <span className="block text-xl font-semibold leading-snug wrap-anywhere group-hover:underline group-hover:underline-offset-4">{event.name}</span>
            <span lang={htmlLang(badge.languageCode)} className="mb-1 block font-native text-lg text-ink-soft wrap-anywhere">{badge.fullNameNative}</span>
            <span className="sm:hidden"><Chip status={status} /></span>
          </span>
          <span className="max-sm:hidden"><Chip status={status} /></span>
          <svg aria-hidden="true" viewBox="0 0 20 20" className={`size-6 shrink-0 transition-transform motion-reduce:transition-none ${open ? "rotate-180" : ""}`}><path d="M4 7l6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
      </h3>
      <div id={panel} hidden={!open} className={open ? "pb-7 pt-3" : ""}>{open && <Badge badge={badge} {...rest} />}</div>
    </li>
  );
}

export function MyBadges({ name, badges, origin, leaving, onLeave, savable, onSave, onSignIn }: {
  /** Null when nobody is signed in, and these are the badges made on this phone. */
  name: string | null;
  /** The first one is shown in full. */
  badges: MyBadge[];
  /** The site's public address, for the QR codes. */
  origin: string;
  leaving: boolean;
  /** Signs out, or takes everything off the phone when nobody is signed in. */
  onLeave: () => void;
  /** Badges on this phone that can still be saved to an account. */
  savable: readonly string[];
  onSave: (cardId: string) => void;
  onSignIn: () => void;
}) {
  const [asked, setAsked] = useState(false);
  const [first, ...others] = badges;
  // Signed out, the yellow box below asks once for all of them.
  const saveFor = (cardId: string) => (name && savable.includes(cardId) ? () => onSave(cardId) : null);
  return (
    <>
      <div className="flex flex-wrap items-baseline justify-between gap-x-8">
      <PageTitle>My badges</PageTitle>
      {name ? (
        <p className="mt-1 text-lg text-ink-soft wrap-anywhere">
          Signed in as {name}.{" "}
          <button type="button" disabled={leaving} onClick={onLeave} className={`${LINK} text-ink`}>Sign out</button>
        </p>
      ) : asked ? (
        <p role="alert" className="mt-1 flex flex-wrap items-center gap-x-5 text-lg">
          Take all badges and posts off this phone?
          <button type="button" onClick={onLeave} className={LINK}>Take them off</button>
          <button type="button" autoFocus onClick={() => setAsked(false)} className={LINK}>Keep them</button>
        </p>
      ) : (
        <p className="mt-1 text-lg text-ink-soft">
          Made on this phone.{" "}
          <button type="button" onClick={() => setAsked(true)} className={`${LINK} text-ink`}>Not you?</button>
        </p>
      )}
      </div>

      {!first ? (
        <div className="hand-drawn mt-5 flex grow flex-col justify-center bg-white p-6 sm:p-12">
          <h2 className="font-display text-3xl">No badges yet</h2>
          <p className="mb-6 mt-2 max-w-[48ch] text-xl leading-snug text-ink-soft">
            Open the link your organiser sent you and say your name. Your badge then shows up here.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link href="/participate/demo" className={PRIMARY}>Make a sample badge</Link>
            <Link href="/post" className={SECONDARY}>Make a post</Link>
          </div>
        </div>
      ) : (
        <article aria-labelledby="first-badge" className="mt-4 md:mt-6">
          <h2 id="first-badge" className="sr-only">{first.event.name}</h2>
          <p className="mb-4 text-center md:hidden"><Chip status={first.status} /></p>
          <Badge key={first.cardId} badge={first} origin={origin} save={saveFor(first.cardId)} first />
        </article>
      )}

      {!name && first && (
        <section aria-labelledby="keep" className="mt-10 flex flex-wrap items-center gap-x-10 gap-y-4 border-t-2 border-ink pb-6 pt-6">
          <div className="min-w-0 max-w-[52ch] flex-1 basis-72">
            <h2 id="keep" className="text-xl font-semibold leading-snug">{savable.length > 0 ? "Open your badge on any phone" : "Badges from another phone?"}</h2>
            <p className="mt-1 text-lg leading-snug">{savable.length > 0 ? "Save it to an account. Until then it is only on this phone." : "Sign in to see everything you saved."}</p>
          </div>
          <button type="button" onClick={savable[0] ? () => onSave(savable[0]!) : onSignIn} className={SECONDARY}>{savable.length > 0 ? "Save your badge" : "Sign in"}</button>
        </section>
      )}

      {others.length > 0 && (
        <section aria-labelledby="others" className="mt-10">
          <h2 id="others" className="mb-4 font-display text-3xl">Other badges</h2>
          <ul className="grid items-start gap-4 md:grid-cols-2 xl:grid-cols-3">
            {others.map((badge) => <Row key={badge.cardId} badge={badge} origin={origin} save={saveFor(badge.cardId)} />)}
          </ul>
        </section>
      )}
      {first && isLive(first.status) && <PostBar key={`${first.cardId}-${first.status}`} badge={first} />}
    </>
  );
}
