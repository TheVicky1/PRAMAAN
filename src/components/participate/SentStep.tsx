"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { me } from "@/components/app/me";
import { CardDownloads } from "@/components/card/CardDownloads";
import { IdCard } from "@/components/card/IdCard";
import { HearName } from "@/components/card/HearName";
import { HelpDesk } from "@/components/helpdesk/HelpDesk";
import { PRIMARY, SECONDARY } from "@/components/organiser/ui";
import { SaveBadge } from "@/components/participant/SaveBadge";
import { claims } from "@/components/participant/claims";
import { MY_BADGES, postEditor, postWithBadge } from "@/components/participant/links";
import { forgetPosts, hasPost } from "@/components/post/visit-store";
import { cardLink } from "@/lib/events/links";
import type { PublicEvent } from "@/lib/events/public-event";
import type { PublicVerifyResponse } from "@/types/pramaan";
import { askAgainIn, isLive, isWaiting } from "./flow";
import { getCard, toProblem, type ParticipateError } from "./participate-api";
import { LINK, Notice, StepTitle } from "./ui";

const RETRY_MS = 10_000;

/** Asks for the badge for as long as its status can change. Rests while the page is hidden. */
function useBadge(cardId: string) {
  const [card, setCard] = useState<PublicVerifyResponse | null>(null);
  const [problem, setProblem] = useState<ParticipateError | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const left = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    // Null once nothing can change any more.
    let wait: number | null = RETRY_MS;
    let asking = false;

    const ask = async () => {
      if (asking || wait === null || document.hidden) return;
      clearTimeout(timer);
      asking = true;
      try {
        const latest = await getCard(cardId, left.signal);
        if (left.signal.aborted) return;
        setCard(latest);
        setProblem(null);
        wait = askAgainIn(latest.status);
      } catch (error) {
        if (left.signal.aborted) return;
        const failed = toProblem(error);
        setProblem(failed);
        wait = failed.status === 404 || failed.status === 400 ? null : RETRY_MS;
      } finally {
        asking = false;
      }
      if (wait !== null) timer = setTimeout(ask, wait);
    };

    void ask();
    document.addEventListener("visibilitychange", ask);
    return () => {
      left.abort();
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", ask);
    };
  }, [cardId, attempt]);

  return { card, problem, retry: () => setAttempt((count) => count + 1) };
}

/** Nobody can say how long the organiser takes, so it shows what is done and what is left. */
function Progress({ approved }: { approved: boolean }) {
  const steps = [
    { name: "Sent", state: "done" },
    { name: approved ? "Checked" : "Being checked", state: approved ? "done" : "now" },
    { name: "Approved", state: approved ? "done" : "left" },
  ];
  return (
    <ol aria-label="Where your badge is" className="flex max-w-md">
      {steps.map(({ name, state }, index) => (
        <li key={name} aria-current={state === "now" ? "step" : undefined} className="relative flex-1 text-center">
          {index > 0 && <span aria-hidden="true" className={`absolute right-1/2 top-[1.05rem] h-1 w-full ${state === "left" ? "bg-line" : "bg-ink"}`} />}
          <span aria-hidden="true" className={`relative z-10 mx-auto grid size-9 place-items-center rounded-full border-[3px] text-lg font-bold ${state === "done" ? "border-ink bg-ink text-white" : state === "now" ? "border-ink bg-signal ring-4 ring-signal/40" : "border-line bg-white"}`}>{state === "done" ? "✓" : ""}</span>
          <span className={`mt-1.5 block text-lg leading-tight ${state === "left" ? "text-ink-soft" : "font-semibold"}`}>{name}{state === "done" && <span className="sr-only">, done</span>}</span>
        </li>
      ))}
    </ol>
  );
}

export function SentStep({ event, origin, cardId, sentEarlier, justSent, onAnother }: {
  event: PublicEvent;
  origin: string;
  cardId: string;
  sentEarlier: boolean;
  /** False when the badge was found in the phone's memory. */
  justSent: boolean;
  onAnother: () => void;
}) {
  const { card, problem, retry } = useBadge(cardId);
  const drawing = useRef<HTMLDivElement>(null);
  const gone = problem?.status === 404;
  // Every other page can now greet them by name. Only once, so "Not you?" in another tab stays that way.
  useEffect(() => {
    if (!card) return;
    const { languageCode, fullNameEn, fullNameNative, status } = card;
    me.write({ cardId, status, languageCode, fullNameEn, fullNameNative, eventId: event.id, eventName: event.name });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, when the badge opens
  }, [card === null]);
  useEffect(() => {
    if (gone) {
      me.update(cardId, null);
      forgetPosts(cardId, true);
    } else if (card) {
      me.update(cardId, card.status);
      if (card.status === "valid") me.seen(cardId);
    }
  }, [gone, cardId, card]);
  /** The last thing this phone knew was that it was still waiting, so the approval is news. */
  const [hadToWait, setHadToWait] = useState(() => {
    const known = me.read();
    return known?.cardId === cardId && (isWaiting(known.status) || known.news === true);
  });
  useEffect(() => { if (card && isWaiting(card.status)) setHadToWait(true); }, [card]);
  const [written, setWritten] = useState(() => hasPost(cardId, event.id));
  useEffect(() => setWritten(hasPost(cardId, event.id)), [cardId, event.id, card?.status]);
  const [claim, setClaim] = useState(() => claims.read(cardId));
  // A badge that was turned down or removed has nothing left to save.
  const canSave = !gone && card !== null && isLive(card.status);
  const another = (
    <div>
      <button type="button" onClick={onAnother} className={SECONDARY}>Make another badge</button>
      <p className="mt-2 text-ink-soft">This phone will then show the new badge instead.{canSave && claim && claim !== "saved" && " Save this one first if you want to keep it."}</p>
    </div>
  );

  if (problem?.status === 404 || problem?.status === 400) {
    return (
      <div className="space-y-6">
        <Notice>This badge is no longer there. The organiser may have removed it.</Notice>
        {another}
      </div>
    );
  }
  if (!card) {
    return problem
      ? <Notice action={{ label: "Try again", onClick: retry }}>{problem.message}</Notice>
      : <p role="status" className="text-xl">Opening your badge</p>;
  }

  const waiting = isWaiting(card.status);
  const arrived = card.status === "valid" && hadToWait;
  const page = (
    <div className="grid gap-x-12 gap-y-8 md:grid-cols-2 md:grid-rows-[auto_1fr]">
      <div className="space-y-6">
        <div role="status">
          {waiting && <StepTitle key="waiting" id="waiting" language={card.languageCode} />}
          {card.status === "valid" && <StepTitle key="approved" id="approved" language={card.languageCode} />}
          {!waiting && card.status !== "valid" && (
            <h1 className="font-display text-4xl leading-tight">{card.status === "expired" ? "This badge has expired" : "This badge is not valid"}</h1>
          )}
          <p className="mt-4 text-xl leading-snug">
            {waiting && `${event.issuerName} has your badge. This page updates by itself, and you can close it and open the same link later.`}
            {card.status === "valid" && `${event.issuerName} checked and approved it.`}
            {!waiting && card.status !== "valid" && `Ask ${event.issuerName} what to do next.`}
          </p>
        </div>
        {(waiting || arrived) && <Progress approved={!waiting} />}
      </div>
      <div className="space-y-6 max-md:order-last">
        {waiting && (
          <section className="hand-drawn bg-white p-5 text-ink sm:p-7">
            <h2 className="font-display text-3xl leading-tight">{written ? "Your post is saved" : "Make your post while you wait"}</h2>
            <p className="mt-2 max-w-[52ch] text-lg leading-snug">
              {written ? "You can share it now, or add your badge to it once it’s approved." : "It stays on this phone, and you can add your badge to it once it’s approved."}
            </p>
            <Link href={`/post?event=${event.id}`} className={`mt-5 ${PRIMARY}`}>{written ? "Open your post" : "Make your post"}</Link>
          </section>
        )}
        {isLive(card.status) && <SaveBadge cardId={cardId} claim={claim} justSent={justSent} onClaim={setClaim} />}
        {sentEarlier && (
          <Notice>You had already sent this badge, so your last change was not added. If something is wrong, make another badge.</Notice>
        )}
        {problem && <p className="text-lg text-ink-soft">Could not check for news just now. Trying again soon.</p>}
        {/* A new status starts it again, or it would keep giving the old answer. */}
        <HelpDesk key={card.status} cardId={card.cardId} />
        {card.status !== "valid" && another}
      </div>
      {/* On a phone an approved badge comes right under the news. A waiting one has nothing to do yet, so it is last. */}
      <div className={`space-y-6 md:col-start-2 md:row-span-2 md:row-start-1 ${waiting ? "max-md:order-last" : ""}`}>
        <div className={arrived ? "animate-badge-in motion-reduce:animate-none" : ""}>
          <IdCard ref={drawing} event={event} card={card} link={cardLink(card.cardId, origin)} />
        </div>
        {card.status === "valid" && card.audioUrl && <HearName src={card.audioUrl} language={card.languageCode} label="Hear my name" />}
        {card.status === "valid" && (
          <nav aria-label="Your badge" className="flex flex-wrap items-center gap-x-6 gap-y-3">
            {written
              ? <Link href={postWithBadge(cardId)} className={PRIMARY}>Put it on your post</Link>
              : <Link href={postEditor(cardId)} className={PRIMARY}>Make your post</Link>}
            {claim !== "saved" && <Link href={MY_BADGES} className={LINK}>My badges</Link>}
          </nav>
        )}
        {card.status === "valid" && <CardDownloads card={drawing} names={[event.name, card.fullNameEn]} />}
      </div>
    </div>
  );
  if (card.status !== "valid") return page;
  return (
    <>
      {page}
      <div className="mt-14 border-t-2 border-ink pt-9">{another}</div>
    </>
  );
}
