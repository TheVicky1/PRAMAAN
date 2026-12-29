"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { postEditor } from "@/components/participant/links";
import { forgetBadge } from "@/components/participate/forget";
import { getCard, toProblem } from "@/components/participate/participate-api";
import { htmlLang } from "@/lib/languages";
import type { CardStatus } from "@/types/pramaan";
import { me as memory, useMe } from "./me";

const POLL_MS = 15_000;
const RING = "rounded-sm focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-cobalt";
const SAYS: Record<CardStatus, string> = {
  pending: "Waiting for approval",
  flagged: "Waiting for approval",
  valid: "Approved",
  revoked: "Not valid",
  expired: "Expired",
};

/** Who this phone knows, and the one thing to do next. Nothing for a new visitor. */
export function MeStrip() {
  const me = useMe();
  const pathname = usePathname();
  const cardId = me?.cardId;
  /** The badge they were asked about. Taking it off the phone can't be undone. */
  const [asked, setAsked] = useState<string | null>(null);
  const waiting = me?.status === "pending" || me?.status === "flagged";

  // The organiser may decide at any time, so the news reaches people on every page.
  useEffect(() => {
    if (!cardId) return;
    const left = new AbortController();
    const ask = () => {
      if (document.hidden) return;
      getCard(cardId, left.signal).then(
        ({ status }) => { if (!left.signal.aborted) memory.update(cardId, status); },
        (error) => { if (!left.signal.aborted && toProblem(error).status === 404) memory.update(cardId, null); }
      );
    };
    ask();
    const timer = waiting ? setInterval(ask, POLL_MS) : undefined;
    return () => {
      left.abort();
      clearInterval(timer);
    };
  }, [cardId, waiting]);

  if (!me) return null;
  // These pages already show the badge itself.
  if (pathname === `/participate/${me.eventId}` || pathname === postEditor(me.cardId)) return null;
  const next = me.status === "valid"
    ? { href: postEditor(me.cardId), label: "Make your post" }
    : { href: `/participate/${me.eventId}`, label: "See your badge" };
  const plain = `py-1 text-ink-soft underline underline-offset-4 hover:text-ink ${RING}`;
  if (asked === me.cardId) {
    return (
      <section aria-label="You" className="border-b-2 border-ink bg-white text-ink">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-5 gap-y-1 px-5 py-2.5 sm:px-8">
          <p role="alert" className="min-w-0 text-lg leading-snug wrap-anywhere">Remove {me.fullNameEn}&rsquo;s badge from this phone?</p>
          <p className="flex shrink-0 items-center gap-5 sm:ml-auto">
            <button type="button" onClick={() => forgetBadge(me.eventId, me.cardId)} className={`py-1 text-lg font-semibold underline decoration-geru decoration-3 underline-offset-4 ${RING}`}>Remove it</button>
            <button type="button" autoFocus onClick={() => setAsked(null)} className={plain}>Keep it</button>
          </p>
        </div>
      </section>
    );
  }
  return (
    <section aria-label="You" className="border-b-2 border-ink bg-white text-ink">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-5 gap-y-1 px-5 py-2.5 sm:px-8">
        <p role="status" className="min-w-0 text-lg leading-snug wrap-anywhere">
          <span lang={htmlLang(me.languageCode)} className="font-native font-semibold">{me.fullNameNative}</span>
          {me.fullNameNative !== me.fullNameEn && <span className="max-sm:hidden"> {me.fullNameEn}</span>}
          <span className="text-base text-ink-soft before:content-['_·_']">{SAYS[me.status]}<span className="max-sm:hidden">, {me.eventName}</span></span>
        </p>
        <p className="flex shrink-0 items-center gap-5 sm:ml-auto">
          <Link href={next.href} className={`py-1 text-lg font-semibold underline decoration-geru decoration-3 underline-offset-4 ${RING}`}>{next.label}</Link>
          <button type="button" onClick={() => setAsked(me.cardId)} className={plain}>Not you?</button>
        </p>
      </div>
    </section>
  );
}
