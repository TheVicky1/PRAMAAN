"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { me } from "@/components/app/me";
import { NextStep } from "@/components/app/NextStep";
import { CardDownloads } from "@/components/card/CardDownloads";
import { IdCard } from "@/components/card/IdCard";
import { SocialShareKit } from "@/components/card/SocialShareKit";
import { HelpDesk } from "@/components/helpdesk/HelpDesk";
import { PRIMARY, SECONDARY } from "@/components/organiser/ui";
import { SaveBadge } from "@/components/participant/SaveBadge";
import { claims } from "@/components/participant/claims";
import { MY_BADGES, postEditor } from "@/components/participant/links";
import { cardLink, eventLink } from "@/lib/events/links";
import type { PublicEvent } from "@/lib/events/public-event";
import type { PublicVerifyResponse } from "@/types/pramaan";
import { askAgainIn, isLive, isWaiting, savedCaptions } from "./flow";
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
    if (gone) me.update(cardId, null);
    else if (card) me.update(cardId, card.status);
  }, [gone, cardId, card]);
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
  const page = (
    <div className="grid gap-8 md:grid-cols-2 md:gap-12">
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
        {card.status === "valid" && (
          <nav aria-label="Your badge" className="flex flex-wrap items-center gap-x-6 gap-y-3">
            <Link href={postEditor(cardId)} className={PRIMARY}>Make your post</Link>
            {claim !== "saved" && <Link href={MY_BADGES} className={LINK}>My badges</Link>}
          </nav>
        )}
        {waiting && (
          <NextStep
            title="Been to the event already?"
            text="Talk for 20 seconds about what happened and get a finished post. You don’t need to wait for the approval."
            go={{ href: `/post?event=${event.id}`, label: "Make your post now" }}
          />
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
      <div className="space-y-5">
        <IdCard ref={drawing} event={event} card={card} link={cardLink(card.cardId, origin)} />
        {card.status === "valid" && <CardDownloads card={drawing} names={[event.name, card.fullNameEn]} />}
      </div>
    </div>
  );
  if (card.status !== "valid") return page;
  // Only the name and language go on: the kit never sees the card id.
  const { languageCode, fullNameEn, fullNameNative } = card;
  return (
    <>
      {page}
      <SocialShareKit
        event={event}
        holder={{ languageCode, fullNameEn, fullNameNative, fields: {} }}
        link={eventLink(event.id, origin)}
        captions={savedCaptions.read(cardId)}
      />
      <div className="mt-14 border-t-2 border-ink pt-9">{another}</div>
    </>
  );
}
